
$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$python = Join-Path $root "backend\.venv-local\Scripts\python.exe"

if (!(Test-Path $python)) {
    Write-Host "Backend virtual environment not found!" -ForegroundColor Red
    exit 1
}

$env:CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"

Write-Host "Starting FindIt backend..." -ForegroundColor Cyan

Start-Process -FilePath $python `
    -ArgumentList "app.py" `
    -WorkingDirectory (Join-Path $root "backend")

Write-Host "Starting FindIt frontend..." -ForegroundColor Cyan

Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort" `
    -WorkingDirectory $root

Start-Sleep -Seconds 3

Start-Process "http://127.0.0.1:5173"

Write-Host "FindIt is starting!" -ForegroundColor Green
