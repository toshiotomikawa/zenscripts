#Requires -Version 5.1
<# Removes the Aliases context-menu entry. Does not delete script files. #>
Add-Type -AssemblyName System.Windows.Forms
$Keys = 'ZenAliases', 'AliasesAlias' | ForEach-Object { "HKCU:\Software\Classes\Directory\Background\shell\$_" }
$confirm = [System.Windows.Forms.MessageBox]::Show(
    "Remove the aliases context menu entry?`n`nFiles in:`n  $PSScriptRoot`nwill not be deleted.",
    'Aliases Uninstaller', 'YesNo', 'Warning')
if ($confirm -ne 'Yes') { exit 0 }
foreach ($Key in $Keys) {
    if (Test-Path -LiteralPath $Key) { Remove-Item -LiteralPath $Key -Recurse -Force }
}
[System.Windows.Forms.MessageBox]::Show(
    'The aliases menu entry was removed.',
    'Aliases Uninstalled', 'OK', 'Information') | Out-Null
