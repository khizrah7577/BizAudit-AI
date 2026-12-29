# Keeps every cache and temp file inside the project folder, so nothing new lands on C:.
$Root = Split-Path -Parent $PSScriptRoot
if ($Root -like 'C:*') { throw "Move the project off the C: drive first (current: $Root)." }
$Cache = Join-Path $Root '.cache'
New-Item -ItemType Directory -Force -Path "$Cache\npm", "$Cache\pip", "$Cache\tmp" | Out-Null
$env:npm_config_cache = "$Cache\npm"
$env:PIP_CACHE_DIR = "$Cache\pip"
$env:TEMP = "$Cache\tmp"
$env:TMP = "$Cache\tmp"

foreach ($tool in 'node', 'npm', 'python') {
    $found = Get-Command $tool -ErrorAction SilentlyContinue
    if (-not $found) { throw "$tool was not found. Install it to D: and add it to PATH." }
    if ($found.Source -like 'C:*') { Write-Warning "$tool runs from $($found.Source). Your D: install is not first on PATH." }
}
