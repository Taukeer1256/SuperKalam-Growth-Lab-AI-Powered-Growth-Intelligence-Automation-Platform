# Start SuperKalam Growth Lab locally (Backend + Frontend)
$ErrorActionPreference = "Stop"

Write-Host "Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Cyan
Start-Process -FilePath "e:\Superkalam\backend\.venv\Scripts\python.exe" -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory "e:\Superkalam\backend"

Write-Host "Starting Next.js frontend on http://localhost:3000 ..." -ForegroundColor Cyan
Set-Location "e:\Superkalam\frontend"
npm run dev
