#Requires -Version 5.1
# Install or update the Aliases runtime and its Explorer context-menu entry.
$ErrorActionPreference = 'Stop'
$SourceDir = Split-Path $PSScriptRoot -Parent
$InstallDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Aliases'
$SameDir = [IO.Path]::GetFullPath($SourceDir).TrimEnd('\') -eq [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
$RuntimeFiles = @('aliases.py', 'assets\aliases.ico', 'installer.ps1', 'uninstaller.ps1', 'setup\repair-paths.ps1')
foreach ($file in $RuntimeFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $SourceDir $file) -PathType Leaf)) {
        throw "Required file missing: $file"
    }
}
$PythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue
$PythonExe = if ($PythonCommand) { $PythonCommand.Source } else { $null }
if (-not $PythonExe -and (Test-Path -LiteralPath (Join-Path $SourceDir 'python-path.txt'))) {
    $PythonExe = [IO.File]::ReadAllText((Join-Path $SourceDir 'python-path.txt')).Trim()
}
if (-not $PythonExe -or -not (Test-Path -LiteralPath $PythonExe -PathType Leaf)) {
    throw 'Python unavailable: install Python 3.10+ or restore the configured interpreter.'
}
& $PythonExe -c 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)'
if ($LASTEXITCODE -ne 0) { throw 'A working Python 3.10+ installation is required.' }
$PythonWindowExe = Join-Path (Split-Path $PythonExe -Parent) 'pythonw.exe'
if (-not (Test-Path -LiteralPath $PythonWindowExe -PathType Leaf)) {
    throw 'pythonw.exe must be installed beside python.exe for the hidden context-menu launch.'
}
New-Item -ItemType Directory -Path (Join-Path $InstallDir 'setup') -Force | Out-Null
if (-not $SameDir) {
    foreach ($file in $RuntimeFiles) {
        $destination = Join-Path $InstallDir $file
        New-Item -ItemType Directory -Path (Split-Path $destination -Parent) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $SourceDir $file) -Destination $destination -Force
    }
}
[IO.File]::WriteAllText((Join-Path $InstallDir 'python-path.txt'), $PythonExe, [Text.UTF8Encoding]::new($false))
if (-not $SameDir) {
    [IO.File]::WriteAllText((Join-Path $SourceDir 'python-path.txt'), $PythonExe, [Text.UTF8Encoding]::new($false))
}

function Reg-Escape([string]$Value) { $Value.Replace('\', '\\').Replace('"', '\"') }
$Command = '"{0}" "{1}" "%V\."' -f $PythonWindowExe, (Join-Path $InstallDir 'aliases.py')
$Icon = Join-Path $InstallDir 'assets\aliases.ico'
# Explorer stacks "Position"="Top" entries in reverse key-name order, so this
# key must sort after ShufflesOrganize for aliases to sit above shuffles.
$regContent = @"
Windows Registry Editor Version 5.00

[HKEY_CURRENT_USER\Software\Classes\Directory\Background\shell\ZenAliases]
@="aliases"
"Icon"="$(Reg-Escape $Icon)"
"Position"="Top"

[HKEY_CURRENT_USER\Software\Classes\Directory\Background\shell\ZenAliases\command]
@="$(Reg-Escape $Command)"

"@
$RegFile = Join-Path $InstallDir 'setup\setup.reg'
[IO.File]::WriteAllText($RegFile, $regContent, [Text.Encoding]::Unicode)
if (-not $SameDir) {
    Copy-Item -LiteralPath $RegFile -Destination (Join-Path $SourceDir 'setup\setup.reg') -Force
}
& reg.exe import $RegFile | Out-Host
if ($LASTEXITCODE -ne 0) { throw "reg import failed: $LASTEXITCODE" }
$Key = 'HKCU:\Software\Classes\Directory\Background\shell\ZenAliases'
if ((Get-Item -LiteralPath "$Key\command").GetValue('') -ne $Command) {
    throw 'Registry command verification failed.'
}
if ((Get-Item -LiteralPath $Key).GetValue('Icon') -ne $Icon) {
    throw 'Registry icon verification failed.'
}
if ((Get-Item -LiteralPath $Key).GetValue('Position') -ne 'Top') {
    throw 'Registry position verification failed.'
}
# Remove the entry earlier versions registered.
$OldKey = 'HKCU:\Software\Classes\Directory\Background\shell\AliasesAlias'
if (Test-Path -LiteralPath $OldKey) { Remove-Item -LiteralPath $OldKey -Recurse -Force }
Write-Host "Installed Aliases runtime: $InstallDir"
