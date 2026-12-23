# Aliases

Adds **aliases** to the File Explorer menu. It shuffles a folder's images and videos and renames them into one numbered sequence, each keeping its own extension:

```text
01.jpg
02.png
03.webp
```

A folder with 100 or more files gets as many digits as it needs (`001`, `002`), so the names stay in order.

Supported files:

```text
.jpg .jpeg .png .gif .bmp .tif .tiff .webp .heic .heif .avif
.mp4 .mov .avi .mkv .wmv .flv .webm .m4v
```

## Install

Needs Python 3.10 or newer. Right-click `installer.ps1` and choose **Run with PowerShell**. No administrator rights are needed. On Windows 11 the entry may sit under **Show more options**.

## Use

Right-click empty space inside a folder and choose **aliases**.

## Uninstall

Right-click `uninstaller.ps1` and choose **Run with PowerShell**.
