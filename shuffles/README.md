# Shuffles

**Installed runtime:** `%LOCALAPPDATA%\Programs\Shuffles`

The source repository may live anywhere. Moving or archiving it does not affect the installed context menu.

Shuffles is a Windows context-menu utility for organizing media files in a folder. It randomizes eligible files and renames them into clean per-extension sequences such as:

```text
folder-name-1.jpg
folder-name-2.jpg
folder-name-1.png
folder-name-2.png
```

The filename base is derived from the parent folder name, normalized to lowercase, and whitespace is replaced with dashes. For example, a folder named `Bob Photos` is renamed as `bob-photos-1.jpg`, `bob-photos-2.jpg`, etc.

The per-extension numbering is intentional. It keeps each media type easy to identify and batch-process later.

## Supported Files

Shuffles handles these extensions:

```text
.jpg .jpeg .png .gif .bmp .tif .tiff .webp .heic .heif .avif
.mp4 .mov .avi .mkv .wmv .flv .webm .m4v
```

Hidden eligible media files are automatically unhidden before organizing and included in the shuffle.

## Install

1. Place the project folder anywhere on the machine.
2. Right-click `installer.ps1`.
3. Select **Run with PowerShell**.
4. Confirm installation into `%LOCALAPPDATA%\Programs\Shuffles`.

The installer creates a per-user Windows context-menu entry:

```text
Organize this folder
```

No administrator access is required for the normal install path. On Windows 11, the entry may appear under **Show more options**.

### Updates and repair

The installer copies the runtime files to `%LOCALAPPDATA%\Programs\Shuffles` and registers that stable location. The context menu launches the validated absolute path to `pythonw.exe` directly, so it needs no console window, VBScript, batch shell, or Python lookup through Explorer's PATH. The installed runtime has no dependency on the source folder. The registered target ends in `\.` to safely handle trailing backslashes and drive roots.

**Moving the source folder requires no repair.** After editing the code, run `installer.ps1` again, or run this silent update from the current source folder:

```powershell
powershell -ExecutionPolicy Bypass -File ".\setup\repair-paths.ps1"
```

To repair the registration without the source repository:

```powershell
& "$env:LOCALAPPDATA\Programs\Shuffles\setup\repair-paths.ps1"
```

Python 3.10+ with `pythonw.exe` must be available when installing. Once installed, Explorer does not need Python on PATH. The validated interpreter must remain at its installed location; if Python itself is moved or replaced, install/repair refreshes that location. Leave the Shuffles runtime in its stable location. Source edits take effect after running install/update.

## Use

Right-click empty space inside a folder and choose **Organize this folder**.

Shuffles will:

1. Find eligible media files in that folder.
2. Randomize their order.
3. Rename them through a two-pass process to avoid name collisions.
4. Write `.shuffles_last.log` in the target folder with details from the latest run.

## Quiet Mode

External tools can invoke Shuffles without GUI dialogs:

```bat
shuffles.bat --quiet --recovery=abort|continue|rollback|discard <target_dir>
```

Quiet mode prints JSON to stdout and exits with:

- `0` on success
- `1` on failure

Example success output:

```json
{"success": true, "renamed": 7, "errors": [], "status": "Renamed 7 file(s).", "recovery_performed": false, "recovery_needed": false}
```

Recovery actions:

- `abort` exits without changing files when recovery data exists.
- `continue` finishes the second rename pass for temporary files still on disk.
- `rollback` restores original filenames from the recovery manifest.
- `discard` deletes stale recovery data without touching media files.

## Recovery

Shuffles writes an interrupted-run manifest to the system temp directory before renaming starts. If a run is interrupted, the next run offers recovery:

- **Yes** rolls back to original filenames.
- **No** continues the unfinished rename.
- **Cancel** exits without changing files.

If the recovery data is stale, Shuffles offers a discard path that clears only the manifest. It does not delete user media.

## Uninstall

Right-click `uninstaller.ps1` and select **Run with PowerShell**.

The uninstaller removes the context-menu registration and generated setup files. The runtime code is retained.

## Notes

- Shuffles is designed for local Windows folders.
- Network shares and cloud-synced folders may have less predictable locking and rename behavior.
- The context-menu registration is per-user (HKCU).
- Moving the source folder does not affect the menu; updates require running install/repair to refresh the installed copy.
- `hide_and_run.vbs` and `setup/setup.reg` are generated at install/repair time — do not edit manually.

## Validation and backup

`python tests/test_installed_runtime.py` tests the exact live registry command and installed batch launcher against disposable media, with Python removed from PATH. GUI cases cover spaces, punctuation, Unicode, and literal `%TEMP%` in target names. The CLI test verifies JSON stdout and exit status.

### Compatibility with an old menu command

Windows was once seen still requesting an old source-folder `hide_and_run.vbs`, although both registry views already held the new command. A cached or external old command is therefore possible. A small compatibility forwarder is installed at that obsolete path; it resolves `%LOCALAPPDATA%\Programs\Shuffles` and invokes the validated Python there. It contains no source-folder dependency and does not require an Explorer restart.

`setup/install-legacy-bridge.ps1 -LegacyLauncher <obsolete hide_and_run.vbs path>` creates this bridge only when absent, or verifies an identical existing bridge. It refuses to overwrite a different file. The installed-runtime tests also exercise the old launcher when present. Keep the compatibility file while older menu consumers may still use it.

The context menu uses the built-in Windows yellow folder icon (`%SystemRoot%\System32\shell32.dll,3`). Install/repair preserves this choice; the menu no longer relies on the custom `assets/icon.ico` file.
