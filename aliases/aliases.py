"""
aliases.py — Shuffle image and video files in a folder, then rename them 01.ext, 02.ext, …

Usage: pythonw aliases.py <target_directory>

Names start at 01 and use two digits. A folder with 100 or more files uses as
many digits as the count needs (001, 002, …) so the names stay in order.
Every file shares one sequence. Each file keeps its own extension.
"""

import os
import sys
import uuid
import random
import pathlib

MEDIA_EXTENSIONS = frozenset({
    ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tif", ".tiff",
    ".webp", ".heic", ".heif", ".avif",
    ".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".webm", ".m4v",
})
LOCK_FILE = ".aliases.lock"
TEMP_PREFIX = "_temp_aliases_"


def collect_media(target_dir: pathlib.Path) -> list[pathlib.Path]:
    files = []
    for path in target_dir.iterdir():
        if path.is_symlink() or not path.is_file():
            continue
        if path.suffix.lower() not in MEDIA_EXTENSIONS:
            continue
        files.append(path)
    return files


def number_width(count: int) -> int:
    return max(2, len(str(count)))


def _temp_path(target_dir: pathlib.Path, suffix: str) -> pathlib.Path:
    while True:
        candidate = target_dir / f"{TEMP_PREFIX}{uuid.uuid4().hex}{suffix}"
        if not candidate.exists():
            return candidate


def _restore(moved: list[tuple[pathlib.Path, pathlib.Path, pathlib.Path]], finished: int) -> list[str]:
    """Undo a partial run. Returns the files that could not be restored.

    Finished files go back to their temporary names first: a final name can be
    another file's original name.
    """
    steps = [(final, temp) for _, temp, final in moved[:finished]]
    steps += [(temp, original) for original, temp, _ in reversed(moved)]
    failures = []
    for source, destination in steps:
        try:
            if source.exists():
                source.rename(destination)
        except OSError as ex:
            failures.append(f"{source.name} -> {destination.name}: {ex}")
    return failures


def alias_media(target_dir: pathlib.Path, rng: random.Random | None = None) -> list[tuple[str, str]]:
    """Shuffle media files, then rename them. Returns (old name, new name) pairs."""
    target_dir = target_dir.resolve()
    if not target_dir.is_dir():
        raise RuntimeError(f"Not a folder:\n{target_dir}")

    files = collect_media(target_dir)
    if not files:
        return []

    (rng or random.SystemRandom()).shuffle(files)
    width = number_width(len(files))
    plan = [(src, f"{index:0{width}d}{src.suffix}") for index, src in enumerate(files, start=1)]

    ours = {src.name.casefold() for src, _ in plan}
    blocked = []
    for _, final in plan:
        if (target_dir / final).exists() and final.casefold() not in ours:
            blocked.append(final)
    if blocked:
        raise RuntimeError(
            "These names already belong to something that is not a media file in this folder:\n"
            + "\n".join(blocked)
        )

    moved: list[tuple[pathlib.Path, pathlib.Path, pathlib.Path]] = []  # original, temp, final
    finished = 0
    try:
        for src, final in plan:
            temp = _temp_path(target_dir, src.suffix)
            src.rename(temp)
            moved.append((src, temp, target_dir / final))
        for _, temp, final in moved:
            temp.rename(final)
            finished += 1
    except OSError as ex:
        failures = _restore(moved, finished)
        detail = f"Could not rename.\n\n{ex}"
        if failures:
            detail += "\n\nSome files could not be restored:\n" + "\n".join(failures)
        else:
            detail += "\n\nThe folder was left unchanged."
        raise RuntimeError(detail) from ex

    return [(original.name, final.name) for original, _, final in moved]


def acquire_lock(target_dir: pathlib.Path) -> pathlib.Path:
    lock = target_dir / LOCK_FILE
    try:
        fd = os.open(str(lock), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError as ex:
        raise RuntimeError(
            f"Aliases is already running in this folder, or a previous run left a lock.\n\n"
            f"If nothing is running, delete:\n{lock}"
        ) from ex
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(str(os.getpid()))
    return lock


def release_lock(lock: pathlib.Path | None) -> None:
    if lock is None:
        return
    try:
        lock.unlink(missing_ok=True)
    except OSError:
        pass


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(1)

    target = pathlib.Path(sys.argv[1])
    lock = None
    try:
        if not target.exists() or not target.is_dir():
            raise RuntimeError(f"Not a folder:\n{target}")
        lock = acquire_lock(target)
        alias_media(target)
    except Exception:
        sys.exit(1)
    finally:
        release_lock(lock)


if __name__ == "__main__":
    main()
