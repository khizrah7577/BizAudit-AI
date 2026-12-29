$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\env.ps1"
function Check { if ($LASTEXITCODE -ne 0) { throw 'The command above failed.' } }

python -c "import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)"
if ($LASTEXITCODE -ne 0) { throw 'Python 3.11 or newer is required.' }

Set-Location "$Root\backend"
if (-not (Test-Path .venv)) { python -m venv .venv; Check }
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt; Check
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m pytest -q; Check

Set-Location "$Root\frontend"
npm install; Check
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run build; Check

Set-Location $Root
Write-Host "Done. Add your keys to backend\.env, then run scripts\run-backend.ps1 and scripts\run-frontend.ps1" -ForegroundColor Green
