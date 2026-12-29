. "$PSScriptRoot\env.ps1"
Set-Location "$Root\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
