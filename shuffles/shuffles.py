"""
shuffles.py  —  Shuffle-rename image/video files in a target directory.

Usage:  python shuffles.py <target_directory> [--quiet] [--recovery=abort|continue|rollback|discard]

Two-pass rename strategy
────────────────────────
Pass 1: every eligible file  →  _temp_shuffles_<12hex-uuid>_<original-stem>.<ext>
Pass 2: temp files           →  <folder_name>-<n>.<ext>  (per-extension counter;
                             names reserved during planning; no per-file dir scan)

Per-extension counter design (intentional)
──────────────────────────────────────────
Files with different extensions receive independent numbering sequences:
  vacation-1.jpg, vacation-2.jpg, vacation-1.png, vacation-2.png …
This lets users easily batch-identify and convert by extension.  If you want a
single unified sequence across all extensions, the counter logic in Pass 2
would need to be replaced with a single shared counter — that is a design
change, not a bug fix.

Manifest-driven recovery
────────────────────────
Before Pass 1, a JSON manifest is written to %TEMP%, keyed to the target
directory by SHA-256 of its resolved absolute path.  The manifest records every
planned rename (original → temp → final).  On normal completion the manifest is
deleted.  If the script crashes mid-run, the manifest persists and is found on
the next run, enabling accurate roll-back or continue-from-temp recovery without
relying on filename parsing.

Lock file
─────────
Written to the target directory as .shuffles.lock.
Uses os.O_CREAT | os.O_EXCL for atomic creation; see note in acquire_lock().

Quiet mode (--quiet)
────────────────────
When invoked with --quiet:
  - No GUI message boxes are shown.
  - The script prints a JSON result to stdout and exits.
  - Exit code 0 on success, 1 on error (including when recovery is needed and
    --recovery is not set to a specific action; default: abort).
  - Use --recovery=abort|continue|rollback|discard to handle interrupted runs silently.

Hidden media
────────────
Eligible files with the Windows hidden attribute are unhidden automatically before
each organize run. Previously skipped hidden files could block Pass 2 by occupying
planned final names (e.g. images-52.jpg).
"""

import os
import sys
import json
import uuid
import ctypes
import pathlib
import hashlib
import datetime
import re
import tempfile

# ── Configuration ────────────────────────────────────────────────────────────

ELIGIBLE_EXTENSIONS: frozenset[str] = frozenset({
    ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".tif",
    ".webp", ".heic", ".heif",
    ".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".webm", ".m4v",
})

TEMP_PREFIX   = "_temp_shuffles_"
LOCK_FILE     = ".shuffles.lock"
LOG_FILE      = ".shuffles_last.log"
VERBOSE_LOG_THRESHOLD = 300  # per-file log lines only below this file count


# ── Path-keyed filenames in %TEMP% ───────────────────────────────────────────

def _dir_hash(path: pathlib.Path) -> str:
    """SHA-256 (first 16 hex chars) of the resolved absolute path string."""
    return hashlib.sha256(str(path).encode("utf-8")).hexdigest()[:16]


def manifest_path(target_dir: pathlib.Path) -> pathlib.Path:
    return pathlib.Path(tempfile.gettempdir()) / f"shuffles_manifest_{_dir_hash(target_dir)}.json"


# ── Windows helpers ──────────────────────────────────────────────────────────

def msgbox(title: str, message: str, style: int = 0x40) -> int:
    """
    Native Windows MessageBox.  Returns the button code.
    style flags: 0x00=OK, 0x01=OKCancel, 0x03=YesNoCancel, 0x04=YesNo
    icon flags:  0x10=Error, 0x30=Warning, 0x40=Information
    """
    return ctypes.windll.user32.MessageBoxW(0, message, title, style)


def set_hidden(path: pathlib.Path) -> None:
    """
    Mark a file hidden on Windows by OR-ing the hidden bit (0x02) into the
    existing attributes rather than overwriting them.
    """
    try:
        existing = ctypes.windll.kernel32.GetFileAttributesW(str(path))
        if existing == -1:
            existing = 0
        ctypes.windll.kernel32.SetFileAttributesW(str(path), existing | 0x02)
    except Exception:
        pass  # non-fatal


def clear_hidden(path: pathlib.Path) -> bool:
    """Remove the Windows hidden attribute. Returns True if the bit was cleared."""
    try:
        existing = ctypes.windll.kernel32.GetFileAttributesW(str(path))
        if existing == -1 or not (existing & 0x02):
            return False
        ctypes.windll.kernel32.SetFileAttributesW(str(path), existing & ~0x02)
        return True
    except Exception:
        return False


def is_hidden(path: pathlib.Path) -> bool:
    attrs = get_file_attrs(path)
    return attrs != -1 and bool(attrs & 0x02)


def get_file_attrs(path: pathlib.Path) -> int:
    """Return Windows file attributes, or -1 on error."""
    try:
        return ctypes.windll.kernel32.GetFileAttributesW(str(path))
    except Exception:
        return -1


# ── Sanitize folder name ─────────────────────────────────────────────────────

def sanitize_name(name: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', '_', name)
    cleaned = re.sub(r'\s+', '-', cleaned)
    cleaned = cleaned.rstrip(' .')
    return cleaned.lower()


# ── Logging ──────────────────────────────────────────────────────────────────

def write_log(target_dir: pathlib.Path, lines: list[str]) -> None:
    log_path = target_dir / LOG_FILE
    try:
        log_path.write_text("\n".join(lines), encoding="utf-8")
        set_hidden(log_path)
    except Exception:
        pass


# ── Lock file ────────────────────────────────────────────────────────────────

def acquire_lock(target_dir: pathlib.Path) -> pathlib.Path:
    """Acquire a lock file.  Returns the lock path on success, raises RuntimeError if locked."""
    lock = target_dir / LOCK_FILE
    payload = f"pid={os.getpid()} started={datetime.datetime.now().isoformat()}"
    try:
        fd = os.open(str(lock), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.write(fd, payload.encode("utf-8"))
        os.close(fd)
        set_hidden(lock)
        return lock
    except FileExistsError:
        try:
            info = lock.read_text(encoding="utf-8").strip()
        except Exception:
            info = "(unreadable)"
        raise RuntimeError(
            f"A shuffle operation is already in progress or a lock file is stuck.\n"
            f"Lock info: {info}\nDelete {lock} and try again."
        )


def release_lock(lock: pathlib.Path) -> None:
    try:
        lock.unlink(missing_ok=True)
    except Exception:
        pass


# ── Manifest ─────────────────────────────────────────────────────────────────

def write_manifest(target_dir: pathlib.Path, entries: list[dict]) -> pathlib.Path:
    mp = manifest_path(target_dir)
    payload = {
        "target_dir": str(target_dir),
        "created": datetime.datetime.now().isoformat(),
        "entries": entries,
    }
    mp.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return mp


def load_manifest(target_dir: pathlib.Path) -> dict | None:
    mp = manifest_path(target_dir)
    if not mp.exists():
        return None
    try:
        return json.loads(mp.read_text(encoding="utf-8"))
    except Exception:
        return None


def delete_manifest(target_dir: pathlib.Path) -> None:
    try:
        manifest_path(target_dir).unlink(missing_ok=True)
    except Exception:
        pass


# ── Recovery (GUI) ───────────────────────────────────────────────────────────

def offer_recovery_gui(target_dir: pathlib.Path, manifest: dict) -> str:
    """
    Present recovery dialog.
    Returns 'rollback', 'continue', 'discard', or 'abort'.
    """
    entries = manifest.get("entries", [])
    created = manifest.get("created", "unknown time")
    pending, finalized, blocked, lost = classify_manifest_entries(target_dir, entries)

    if recovery_is_stale(len(pending), lost, blocked):
        choice = ctypes.windll.user32.MessageBoxW(
            0,
            f"Recovery data from {created} no longer matches this folder.\n\n"
            f"Completed earlier: {finalized}\n"
            f"Blocked by hidden files: {blocked}\n"
            f"No longer found: {lost}\n\n"
            f"The media files here have different names now, so Continue "
            f"cannot finish the old operation.\n\n"
            f"[Yes]    Discard recovery data and organize fresh (recommended)\n"
            f"[No]     Attempt rollback anyway\n"
            f"[Cancel] Abort",
            "Shuffles — Stale Recovery",
            0x03 | 0x30,
        )
        if choice == 6:
            return "discard"
        if choice == 7:
            return "rollback"
        return "abort"

    sample  = "\n  ".join(e["temp"] for e in pending[:5])
    more    = f"\n  … and {len(pending)-5} more" if len(pending) > 5 else ""
    pending_block = (
        f"Still waiting to finish ({len(pending)}):\n  {sample}{more}\n\n"
        if pending else ""
    )

    choice = ctypes.windll.user32.MessageBoxW(
        0,
        f"Found an interrupted shuffle from {created}.\n\n"
        f"Already renamed: {finalized}\n"
        f"Still temporary: {len(pending)}\n"
        f"Blocked by hidden files: {blocked}\n"
        f"Missing/lost: {lost}\n\n"
        f"{pending_block}"
        f"[Yes]    Roll back — restore original filenames\n"
        f"[No]     Continue  — finish renaming the {len(pending)} temp file(s)\n"
        f"[Cancel] Abort     — exit without touching anything",
        "Shuffles — Recovery Needed",
        0x03 | 0x30,
    )
    if choice == 6:
        return "rollback"
    if choice == 7:
        return "continue"
    return "abort"


def do_rollback(target_dir: pathlib.Path, manifest: dict) -> dict:
    """Rollback using manifest. Returns dict with 'restored', 'failed' list."""
    entries  = manifest.get("entries", [])
    failed   = []
    restored = 0

    for e in entries:
        temp_path     = target_dir / e["temp"]
        original_path = target_dir / e["original"]
        final_path    = target_dir / e["final"]

        if original_path.exists() and not temp_path.exists():
            restored += 1
            continue

        if not temp_path.exists():
            if final_path.exists():
                if original_path.exists():
                    failed.append(
                        f"{e['final']} → skipped ('{e['original']}' already exists)"
                    )
                    continue
                try:
                    final_path.rename(original_path)
                    restored += 1
                except OSError as ex:
                    failed.append(f"{e['final']} → {e['original']}: {ex}")
                continue
            failed.append(f"{e['temp']} → not found (original also missing)")
            continue

        if original_path.exists():
            failed.append(f"{e['temp']} → skipped ('{e['original']}' already exists)")
            continue

        try:
            temp_path.rename(original_path)
            restored += 1
        except OSError as ex:
            failed.append(f"{e['temp']} → {e['original']}: {ex}")

    return {"restored": restored, "failed": failed}


# ── File collection ──────────────────────────────────────────────────────────

def collect_eligible(target_dir: pathlib.Path) -> list[pathlib.Path]:
    files = []
    for p in target_dir.iterdir():
        if p.is_symlink():
            continue
        if not p.is_file():
            continue
        if p.name.startswith(TEMP_PREFIX):
            continue
        if p.suffix.lower() not in ELIGIBLE_EXTENSIONS:
            continue
        attrs = get_file_attrs(p)
        if attrs != -1 and (attrs & 0x02):
            continue
        files.append(p)
    return files


def list_hidden_eligible(target_dir: pathlib.Path) -> list[pathlib.Path]:
    """Return hidden media files that would otherwise be eligible for shuffling."""
    hidden: list[pathlib.Path] = []
    for p in target_dir.iterdir():
        if p.is_symlink() or not p.is_file():
            continue
        if p.name.startswith(TEMP_PREFIX):
            continue
        if p.suffix.lower() not in ELIGIBLE_EXTENSIONS:
            continue
        if is_hidden(p):
            hidden.append(p)
    return hidden


def count_hidden_eligible(target_dir: pathlib.Path) -> int:
    return len(list_hidden_eligible(target_dir))


def unhide_eligible_media(target_dir: pathlib.Path) -> list[str]:
    """
    Clear the hidden attribute on eligible media so they are included in shuffles.
    Returns the filenames that were unhidden.
    """
    unhidden: list[str] = []
    for p in list_hidden_eligible(target_dir):
        if clear_hidden(p):
            unhidden.append(p.name)
    return unhidden


def has_leftover_temps(target_dir: pathlib.Path) -> bool:
    """True if any _temp_shuffles_* files remain in the target directory."""
    for p in target_dir.iterdir():
        if p.is_file() and p.name.startswith(TEMP_PREFIX):
            return True
    return False


def count_leftover_temps(target_dir: pathlib.Path) -> int:
    return sum(
        1 for p in target_dir.iterdir()
        if p.is_file() and p.name.startswith(TEMP_PREFIX)
    )


def _name_key(name: str) -> str:
    """Case-insensitive lookup key (Windows filesystem is case-insensitive)."""
    return name.casefold()


def reserved_names(target_dir: pathlib.Path, shuffling: set[str]) -> set[str]:
    """
    Filenames that will remain on disk after Pass 1 — files we are not shuffling
    (hidden media, leftovers from a prior partial run, lock/log files, etc.).
    Keys are casefolded for collision checks.
    """
    shuffling_keys = {_name_key(n) for n in shuffling}
    names: set[str] = set()
    for p in target_dir.iterdir():
        if p.is_symlink() or not p.is_file():
            continue
        if _name_key(p.name) in shuffling_keys:
            continue
        if p.name.startswith(TEMP_PREFIX):
            continue
        names.add(_name_key(p.name))
    return names


def occupied_non_temp_names(target_dir: pathlib.Path) -> set[str]:
    """All non-temp filenames currently present (used during Pass 2)."""
    return reserved_names(target_dir, set())


def path_name_exists(target_dir: pathlib.Path, name: str) -> bool:
    """True if `name` exists in target_dir (case-insensitive on Windows)."""
    return (target_dir / name).exists()


def _final_name_pattern(folder_name: str, ext: str) -> re.Pattern[str]:
    return re.compile(
        rf"^{re.escape(folder_name)}-(\d+){re.escape(ext)}$",
        re.IGNORECASE,
    )


def allocate_final_name(
    folder_name: str,
    ext: str,
    occupied: set[str],
    prefer: str | None = None,
) -> str:
    """
    Pick a collision-free final name, preferring `prefer` when it is free.
    The chosen name is added to `occupied` before returning.
    """
    def is_free(candidate: str) -> bool:
        return _name_key(candidate) not in occupied

    if prefer and is_free(prefer):
        occupied.add(_name_key(prefer))
        return prefer

    start_n = 1
    if prefer:
        m = _final_name_pattern(folder_name, ext).match(prefer)
        if m:
            start_n = int(m.group(1))

    n = start_n
    while True:
        candidate = f"{folder_name}-{n}{ext}"
        n += 1
        if is_free(candidate):
            occupied.add(_name_key(candidate))
            return candidate


def classify_manifest_entries(
    target_dir: pathlib.Path,
    entries: list[dict],
) -> tuple[list[dict], int, int, int]:
    """
    Split manifest entries into:
      pending   — temp file still on disk (needs Pass 2)
      finalized — shuffle completed for this entry
      blocked   — a hidden file occupies the planned final name
      lost      — temp, final, and original all missing (folder changed)
    """
    pending: list[dict] = []
    finalized = 0
    blocked = 0
    lost = 0
    for entry in entries:
        temp_p = target_dir / entry["temp"]
        final_p = target_dir / entry["final"]
        orig_p = target_dir / entry["original"]
        if temp_p.exists():
            pending.append(entry)
            continue
        if final_p.exists() and not orig_p.exists():
            if is_hidden(final_p):
                blocked += 1
            else:
                finalized += 1
            continue
        if orig_p.exists():
            finalized += 1
            continue
        lost += 1
    return pending, finalized, blocked, lost


def recovery_is_stale(pending: int, lost: int, blocked: int) -> bool:
    """True when the manifest no longer describes the files on disk."""
    return pending == 0 and (lost > 0 or blocked > 0)


def complete_recovery_pass2(
    target_dir: pathlib.Path,
    entries: list[dict],
    folder_name: str,
) -> dict:
    """Finish Pass 2 for manifest entries whose temp files still exist."""
    pending, finalized, blocked, lost = classify_manifest_entries(target_dir, entries)
    result = {
        "pending": len(pending),
        "finalized": finalized,
        "blocked": blocked,
        "lost": lost,
        "renamed": 0,
        "errors": [],
    }
    if not pending:
        if recovery_is_stale(len(pending), lost, blocked):
            result["status"] = "stale_manifest"
            return result
        delete_manifest(target_dir)
        result["status"] = "recovery_complete"
        return result

    on_disk = occupied_non_temp_names(target_dir)
    for entry in pending:
        temp_p = target_dir / entry["temp"]
        ext = pathlib.Path(entry["final"]).suffix.lower()
        final_name = allocate_final_name(
            folder_name,
            ext,
            on_disk,
            prefer=entry["final"],
        )
        dest = target_dir / final_name
        try:
            temp_p.rename(dest)
            result["renamed"] += 1
        except OSError as ex:
            result["errors"].append(
                f"Recovery rename failed: {entry['temp']} → {final_name}: {ex}"
            )

    if not result["errors"]:
        delete_manifest(target_dir)
        result["status"] = "recovery_complete"
    else:
        result["status"] = "recovery_partial"
    return result


# ── Pre-flight checks ─────────────────────────────────────────────────────────

def preflight(target_dir: pathlib.Path, folder_name: str) -> None:
    if not folder_name:
        raise RuntimeError(
            f"The target folder's name ('{target_dir.name}') produces an empty "
            f"string after sanitization. Rename the folder to something "
            f"meaningful before organizing it."
        )
    probe = target_dir / f".shuffles_writecheck_{uuid.uuid4().hex[:8]}"
    try:
        probe.touch()
        probe.unlink()
    except OSError as ex:
        raise RuntimeError(
            f"The target directory is not writable:\n  {target_dir}\n\n"
            f"OS error: {ex}\n\nCheck folder permissions and try again."
        ) from ex


# ── Core shuffle (logic only, no GUI) ────────────────────────────────────────

def shuffle_rename(
    target_dir: pathlib.Path,
    files: list[pathlib.Path],
    folder_name: str,
) -> dict:
    """
    Execute the two-pass rename. Returns a dict:
        success: bool
        renamed: int
        errors: list[str]
        rollback_failed: bool  (only meaningful when success is False and renamed==0)
        recovery: bool (True if recovery manifest exists after attempt)
    """
    import random

    unhidden = unhide_eligible_media(target_dir)
    random.shuffle(files)
    verbose_log = len(files) < VERBOSE_LOG_THRESHOLD
    log_lines = [
        f"Run started: {datetime.datetime.now().isoformat()}",
        f"Target: {target_dir}",
        f"Files found: {len(files)}",
    ]
    if unhidden:
        log_lines.append(f"Hidden media files unhidden: {len(unhidden)}")
    log_lines.append("")

    errors = []
    shuffling_names = {src.name for src in files}
    occupied = reserved_names(target_dir, shuffling_names)
    if occupied:
        log_lines.append(
            f"Pre-existing names reserved (not shuffled): {len(occupied)}"
        )
    ext_counters: dict[str, int] = {}
    plan: list[dict] = []

    for src in files:
        uid  = uuid.uuid4().hex[:12]
        ext  = src.suffix.lower()
        ext_counters[ext] = ext_counters.get(ext, 0) + 1
        preferred = f"{folder_name}-{ext_counters[ext]}{ext}"
        final = allocate_final_name(folder_name, ext, occupied, prefer=preferred)
        plan.append({
            "original": src.name,
            "temp":     f"{TEMP_PREFIX}{uid}_{src.stem}{ext}",
            "final":    final,
        })

    mp = write_manifest(target_dir, plan)
    log_lines.append(f"Manifest written: {mp}")

    # Pass 1
    temp_map: list[tuple[pathlib.Path, dict]] = []
    pass1_failed = False
    rollback_failed = False

    pass1_ok = 0
    for entry in plan:
        src  = target_dir / entry["original"]
        dest = target_dir / entry["temp"]
        try:
            src.rename(dest)
            temp_map.append((dest, entry))
            pass1_ok += 1
            if verbose_log:
                log_lines.append(f"PASS1 OK  {entry['original']}  →  {entry['temp']}")
        except OSError as ex:
            errors.append(f"Pass 1 failed: {entry['original']}: {ex}")
            log_lines.append(f"PASS1 ERR {entry['original']}: {ex}")
            pass1_failed = True
            break

    if not verbose_log and pass1_ok:
        log_lines.append(f"PASS1 OK  {pass1_ok} file(s) renamed to temp names")

    if pass1_failed:
        log_lines.append("Pass 1 incomplete — rolling back.")
        rb_failures = []
        for (temp_p, entry) in reversed(temp_map):
            orig_p = target_dir / entry["original"]
            try:
                temp_p.rename(orig_p)
                log_lines.append(f"ROLLBACK  {entry['temp']}  →  {entry['original']}")
            except OSError as ex:
                rb_failures.append(f"{entry['temp']}: {ex}")
                log_lines.append(f"ROLLBACK FAIL {entry['temp']}: {ex}")

        if rb_failures:
            errors.extend(rb_failures)
            rollback_failed = True

        write_log(target_dir, log_lines)
        if not rb_failures:
            delete_manifest(target_dir)
        return {
            "success": False,
            "renamed": 0,
            "errors": errors,
            "rollback_failed": rollback_failed,
            "recovery": not rb_failures,  # True if rollback clean, manifest deleted
        }

    # Pass 2 — final names were reserved during planning; rename directly.
    renamed = 0
    for (temp_p, entry) in temp_map:
        final_name = entry["final"]
        dest = target_dir / final_name
        try:
            temp_p.rename(dest)
            renamed += 1
            if verbose_log:
                log_lines.append(f"PASS2 OK  {entry['temp']}  →  {final_name}")
        except OSError as first_ex:
            on_disk = occupied_non_temp_names(target_dir)
            ext = pathlib.Path(entry["final"]).suffix.lower()
            final_name = allocate_final_name(
                folder_name, ext, on_disk, prefer=entry["final"],
            )
            dest = target_dir / final_name
            log_lines.append(
                f"PASS2 BUMP {entry['final']} → {final_name} ({first_ex})"
            )
            try:
                temp_p.rename(dest)
                renamed += 1
                if verbose_log:
                    log_lines.append(f"PASS2 OK  {entry['temp']}  →  {final_name}")
            except OSError as ex:
                errors.append(
                    f"Pass 2 rename failed: {entry['temp']} → {final_name}: {ex}"
                )
                log_lines.append(f"PASS2 ERR {entry['temp']}: {ex}")

    if not verbose_log and renamed:
        log_lines.append(f"PASS2 OK  {renamed} file(s) renamed to final names")

    log_lines.append(f"\nCompleted: {renamed} renamed, {len(errors)} error(s).")
    write_log(target_dir, log_lines)

    if not errors:
        delete_manifest(target_dir)

    return {
        "success": len(errors) == 0,
        "renamed": renamed,
        "errors": errors,
        "rollback_failed": False,
        "recovery": len(errors) > 0,
    }


# ── Core entry point (no GUI) ────────────────────────────────────────────────

def run_core(target_dir: pathlib.Path, recovery_action: str = "abort") -> dict:
    """
    Run the full shuffle operation without any GUI. Returns a structured result.

    recovery_action: one of 'abort', 'continue', 'rollback' (used if manifest exists)
    """
    result = {
        "success": False,
        "renamed": 0,
        "errors": [],
        "status": "",
        "recovery_performed": False,
    }

    # Validation
    try:
        if not target_dir.is_dir():
            raise RuntimeError(f"Not a valid directory: {target_dir}")
        folder_name = sanitize_name(target_dir.name)
        preflight(target_dir, folder_name)
    except RuntimeError as ex:
        result["status"] = str(ex)
        result["recovery_needed"] = False  # normalize later
        return result

    # Recovery check
    manifest = load_manifest(target_dir)
    if not manifest and has_leftover_temps(target_dir):
        n = count_leftover_temps(target_dir)
        result["recovery_needed"] = True
        result["status"] = (
            f"Found {n} orphaned temp file(s) from a prior shuffle, but no recovery "
            f"manifest was found. Use Roll back from the GUI, or restore manually."
        )
        return result

    if manifest:
        result["recovery_needed"] = True
        if recovery_action == "abort":
            result["status"] = "Recovery needed but --recovery not set to 'continue' or 'rollback'."
            return result
        elif recovery_action == "discard":
            delete_manifest(target_dir)
            result["success"] = True
            result["status"] = "Recovery manifest discarded."
            result["recovery_performed"] = True
            manifest = None
        elif recovery_action == "rollback":
            rb = do_rollback(target_dir, manifest)
            result["recovery_performed"] = True
            if rb["failed"]:
                result["errors"].extend(rb["failed"])
                result["status"] = f"Rollback completed with errors. Restored {rb['restored']} files."
                result["success"] = False
            else:
                delete_manifest(target_dir)
                result["status"] = f"Rollback successful. Restored {rb['restored']} files."
                result["success"] = True
            return result
        elif recovery_action == "continue":
            # Continue handled below after lock acquisition
            pass
        elif recovery_action != "discard":
            result["status"] = f"Invalid --recovery value: '{recovery_action}'"
            return result

    # Lock
    try:
        lock = acquire_lock(target_dir)
    except RuntimeError as ex:
        result["status"] = str(ex)
        result["recovery_needed"] = False
        return result

    try:
        # If we are continuing from a manifest (recovery_action == 'continue')
        if manifest and recovery_action == "continue":
            rec = complete_recovery_pass2(target_dir, manifest["entries"], folder_name)
            result["renamed"] = rec["renamed"]
            result["errors"].extend(rec["errors"])
            result["recovery_performed"] = True
            if rec["status"] == "stale_manifest":
                result["success"] = False
                result["status"] = (
                    "Recovery data no longer matches this folder. "
                    "Use --recovery=discard and run organize again."
                )
            elif rec["status"] == "recovery_complete":
                result["success"] = True
                if rec["renamed"]:
                    result["status"] = f"Recovery finished: renamed {rec['renamed']} file(s)."
                else:
                    result["status"] = "Recovery cleared — all files were already renamed."
            else:
                result["success"] = False
                result["status"] = (
                    f"Recovery incomplete: renamed {rec['renamed']}, "
                    f"{len(rec['errors'])} error(s)."
                )
            if rec["lost"]:
                result["errors"].append(f"{rec['lost']} manifest entries missing on disk.")
            if rec.get("blocked"):
                result["errors"].append(
                    f"{rec['blocked']} entries blocked by hidden files still on disk."
                )
            return result

        # Normal run (unhide happens inside shuffle_rename)
        files = collect_eligible(target_dir)
        if not files:
            result["success"] = True
            result["status"] = "No eligible media files found."
            return result

        shuffle_res = shuffle_rename(target_dir, files, folder_name)
        result["renamed"] = shuffle_res["renamed"]
        result["errors"].extend(shuffle_res["errors"])
        result["success"] = shuffle_res["success"]
        if shuffle_res.get("rollback_failed"):
            result["rollback_failed"] = True

        if shuffle_res["success"]:
            result["status"] = f"Renamed {result['renamed']} file(s)."
        else:
            result["status"] = f"Renamed {result['renamed']} file(s) with {len(shuffle_res['errors'])} error(s)."

        return result

    finally:
        release_lock(lock)


# ── CLI entry point ──────────────────────────────────────────────────────────

def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="Shuffle-rename media files.")
    parser.add_argument("target", nargs="?", help="Target directory")
    parser.add_argument("--quiet", action="store_true", help="Suppress GUI, output JSON to stdout")
    parser.add_argument("--recovery", choices=["abort", "continue", "rollback", "discard"],
                        default="abort", help="Action when recovery manifest exists (default: abort)")

    args = parser.parse_args()

    if not args.target:
        if args.quiet:
            json.dump({"success": False, "status": "No target directory provided."}, sys.stdout)  # Fix 9
            print()
            sys.exit(1)
        else:
            msgbox("Shuffles — Error",
                   "No target directory provided.\nUsage: shuffles.py <directory>", 0x10)
            sys.exit(1)

    target_dir = pathlib.Path(args.target).resolve()

    if args.quiet:
        # Quiet mode: run core logic and output JSON
        result = run_core(target_dir, recovery_action=args.recovery)
        # Fix 5: normalize recovery_needed based on manifest presence
        result.setdefault("recovery_needed", False)
        if not result["recovery_needed"]:
            result["recovery_needed"] = manifest_path(target_dir).exists()
        # Add recovery_performed key if not present (e.g., from early returns)
        result.setdefault("recovery_performed", False)
        json.dump(result, sys.stdout, indent=2)
        print()
        sys.exit(0 if result["success"] else 1)

    # ─── GUI mode (original behaviour) ──────────────────────────────────────

    if not target_dir.is_dir():
        msgbox("Shuffles — Error", f"Not a valid directory:\n{target_dir}", 0x10)
        sys.exit(1)

    folder_name = sanitize_name(target_dir.name)
    try:
        preflight(target_dir, folder_name)
    except RuntimeError as ex:
        msgbox("Shuffles — Cannot Proceed", str(ex), 0x10)
        sys.exit(1)

    manifest = load_manifest(target_dir)
    if not manifest and has_leftover_temps(target_dir):
        n = count_leftover_temps(target_dir)
        msgbox(
            "Shuffles — Orphaned Temp Files",
            f"Found {n} leftover temporary file(s) from a prior shuffle, but no "
            f"recovery manifest was found.\n\n"
            f"Running a new shuffle would ignore those files.\n\n"
            f"Restore them manually from their temp filenames, or delete them if "
            f"duplicates of files already renamed.",
            0x30,
        )
        sys.exit(1)

    if manifest:
        action = offer_recovery_gui(target_dir, manifest)
        if action == "abort":
            sys.exit(0)
        elif action == "discard":
            delete_manifest(target_dir)
            manifest = None
        elif action == "rollback":
            rb = do_rollback(target_dir, manifest)
            if rb["failed"]:
                fail_text = "\n".join(rb["failed"][:15])
                if len(rb["failed"]) > 15:
                    fail_text += f"\n… and {len(rb['failed'])-15} more"
                # Fix 4: exact original strings for partial rollback
                msgbox(
                    "Shuffles — Partial Rollback",
                    f"{rb['restored']} file(s) restored.\n\n"
                    f"{len(rb['failed'])} file(s) could NOT be restored:\n\n{fail_text}\n\n"
                    f"These files remain under their temporary names in:\n{target_dir}",
                    0x30,
                )
            else:
                delete_manifest(target_dir)
                # Fix 4: exact original string for full rollback
                msgbox(
                    "Shuffles — Rolled Back",
                    f"All {rb['restored']} file(s) restored to their original names.",
                    0x40,
                )
            sys.exit(0)
        # action == 'continue': fall through

    # Fix 1: GUI lock collision handling
    try:
        lock = acquire_lock(target_dir)
    except RuntimeError:
        # Reproduce original acquire_lock dialog exactly
        lock_path = target_dir / LOCK_FILE
        try:
            info = lock_path.read_text(encoding="utf-8").strip()
        except Exception:
            info = "(unreadable)"
        msgbox(
            "Shuffles — Already Running",
            f"A shuffle operation appears to be in progress (or a previous run "
            f"crashed and left a lock file).\n\nLock info: {info}\n\n"
            f"If no shuffle is running, delete:\n  {lock_path}\n\nthen try again.",
            0x30,
        )
        sys.exit(1)

    try:
        # Continue mode (manifest already loaded)
        if manifest and manifest.get("entries"):
            rec = complete_recovery_pass2(target_dir, manifest["entries"], folder_name)
            if rec["status"] == "stale_manifest":
                msgbox(
                    "Shuffles — Recovery Out of Date",
                    f"This folder no longer matches the saved recovery data.\n\n"
                    f"Blocked by hidden files: {rec['blocked']}\n"
                    f"Missing from manifest: {rec['lost']}\n\n"
                    f"Run Organize again and choose Discard when prompted.",
                    0x30,
                )
            elif rec["errors"]:
                err_text = "\n".join(rec["errors"][:10])
                if len(rec["errors"]) > 10:
                    err_text += f"\n… and {len(rec['errors'])-10} more"
                msgbox(
                    "Shuffles — Recovery Completed with Errors",
                    f"{rec['renamed']} file(s) renamed.\n"
                    f"Errors ({len(rec['errors'])}):\n{err_text}",
                    0x30,
                )
            elif rec["renamed"]:
                msgbox(
                    "Shuffles — Recovery Complete",
                    f"Finished renaming {rec['renamed']} remaining file(s).\n"
                    f"({rec['finalized']} were already done.)",
                    0x40,
                )
            else:
                msgbox(
                    "Shuffles — Recovery Cleared",
                    f"All {rec['finalized']} file(s) were already renamed.\n"
                    f"Recovery state has been cleared.",
                    0x40,
                )
            return

        # Normal run
        hidden_before = list_hidden_eligible(target_dir)
        if hidden_before:
            msgbox(
                "Shuffles — Hidden Files",
                f"Found {len(hidden_before)} hidden media file(s).\n\n"
                f"They will be unhidden and included in this organize run.",
                0x40,
            )
        files = collect_eligible(target_dir)
        if not files:
            msgbox("Shuffles — Nothing to do",
                   f"No eligible media files found in:\n{target_dir}", 0x40)
            return

        result = shuffle_rename(target_dir, files, folder_name)

        # Fix 2: restore Pass 1 failure dialogs (original exact strings)
        if not result["success"] and result["renamed"] == 0:
            error_text = "\n".join(result["errors"])
            if result.get("rollback_failed"):
                # Rollback had failures
                msgbox(
                    "Shuffles — Partial State (Rollback Failed)",
                    f"Pass 1 failed AND rollback was incomplete.\n\n"
                    f"Files that could not be restored:\n{error_text}\n\n"
                    f"Run the tool again to recover using the saved manifest.",
                    0x10,
                )
            else:
                # Rollback clean
                msgbox(
                    "Shuffles — Pass 1 Failed",
                    f"Renaming could not begin (all changes rolled back).\n\n"
                    f"Error:\n{error_text}\n\n"
                    f"The folder is unchanged.",
                    0x10,
                )
        elif result["errors"]:
            err_text = "\n".join(result["errors"][:10])
            if len(result["errors"]) > 10:
                err_text += f"\n… and {len(result['errors'])-10} more (see log)"
            msgbox(
                "Shuffles — Completed with Errors",
                f"{result['renamed']} file(s) renamed.\n"
                f"Errors ({len(result['errors'])}):\n{err_text}\n\n"
                f"See {LOG_FILE} for details.",
                0x30,
            )
        else:
            delete_manifest(target_dir)
            # Fix 3: removed success dialog – original script is silent on success

    finally:
        release_lock(lock)


if __name__ == "__main__":
    main()
