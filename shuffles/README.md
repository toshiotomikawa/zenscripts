# Shuffles

Adds **Organize this folder** to the File Explorer menu. It shuffles a folder's images and videos and renames them into numbered sequences named after the folder, one sequence per file type:

```text
bob-photos-1.jpg
bob-photos-2.jpg
bob-photos-1.png
```

Supported files:

```text
.jpg .jpeg .png .gif .bmp .tif .tiff .webp .heic .heif .avif
.mp4 .mov .avi .mkv .wmv .flv .webm .m4v
```

Hidden media files are unhidden and included.

## Install

Needs Python 3.10 or newer. Right-click `installer.ps1` and choose **Run with PowerShell**. No administrator rights are needed. On Windows 11 the entry may sit under **Show more options**.

## Use

Right-click empty space inside a folder and choose **Organize this folder**. Each run writes `.shuffles_last.log` in that folder.

If a run is interrupted, the next one offers to roll back to the original names (**Yes**), finish the renaming (**No**) or leave the files alone (**Cancel**). It never deletes your media.

## Uninstall

Right-click `uninstaller.ps1` and choose **Run with PowerShell**.
