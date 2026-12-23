#Requires -Version 5.1
<# Removes the Aliases context-menu entry. Does not delete script files. #>
Add-Type -AssemblyName System.Windows.Forms
$Key = 'HKCU:\Software\Classes\Directory\Background\shell\AliasesAlias'
$confirm = [System.Windows.Forms.MessageBox]::Show(
    "Remove the Alias this folder context menu?`n`nFiles in:`n  $PSScriptRoot`nwill not be deleted.",
    'Aliases Uninstaller', 'YesNo', 'Warning')
if ($confirm -ne 'Yes') { exit 0 }
if (Test-Path -LiteralPath $Key) {
    Remove-Item -LiteralPath $Key -Recurse -Force
}
[System.Windows.Forms.MessageBox]::Show(
    'The Alias this folder menu entry was removed.',
    'Aliases Uninstalled', 'OK', 'Information') | Out-Null
