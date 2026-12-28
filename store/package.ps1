# Builds the ZIP to upload to the Chrome Web Store, containing only what the extension uses.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$version = (Get-Content "$root\manifest.json" -Raw -Encoding UTF8 | ConvertFrom-Json).version
$zip = "$PSScriptRoot\tabgrove-$version.zip"

$files = @('manifest.json', 'popup.html', 'popup.js', 'vault.js', 'style.css', 'background.js')
$files += Get-ChildItem "$root\icons" -File |
  Where-Object { $_.Name -notin 'icon.svg', 'icon-small.svg' -and $_.Extension -in '.png', '.svg' } |
  ForEach-Object { "icons/$($_.Name)" }

if (Test-Path $zip) { Remove-Item $zip }
# Windows' own tar writes forward slashes, which the store needs
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $root $files
if ($LASTEXITCODE -ne 0) { throw 'Could not build the ZIP' }
Write-Output "Created $zip"
