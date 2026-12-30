. "$PSScriptRoot\env.ps1"
Set-Location "$Root\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --reload-dir app --timeout-graceful-shutdown 3 --port 8000
