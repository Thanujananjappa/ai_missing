# Start All Services - Windows PowerShell
# Usage: .\start-services.ps1

Write-Host "================================" -ForegroundColor Cyan
Write-Host "🚀 AI Missing Person System" -ForegroundColor Green
Write-Host "Starting all services..." -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $projectRoot "backend"
$aiServicePath = Join-Path $projectRoot "project/ai-service"
$frontendPath = Join-Path $projectRoot "project"

Write-Host "📁 Paths:" -ForegroundColor Magenta
Write-Host "  Backend:      $backendPath"
Write-Host "  AI Service:   $aiServicePath"
Write-Host "  Frontend:     $frontendPath"
Write-Host ""

# Function to start service in new window
function Start-Service {
    param(
        [string]$Name,
        [string]$Path,
        [string]$Command,
        [string]$Args
    )
    
    Write-Host "▶️  Starting $Name..." -ForegroundColor Yellow
    
    $fullCommand = "cd `"$Path`" && $Command $Args && pause"
    
    if ($Name -eq "Backend") {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", $fullCommand -WindowStyle Normal
    } elseif ($Name -eq "AI Service") {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", $fullCommand -WindowStyle Normal
    } elseif ($Name -eq "Webcam Service") {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", $fullCommand -WindowStyle Normal
    } elseif ($Name -eq "Frontend") {
        Start-Process powershell -ArgumentList "-NoExit", "-Command", $fullCommand -WindowStyle Normal
    }
    
    Write-Host "✅ $Name window opened" -ForegroundColor Green
    Write-Host ""
    Start-Sleep -Seconds 1
}

# Check prerequisites
Write-Host "🔍 Checking prerequisites..." -ForegroundColor Cyan
Write-Host ""

# Check Node.js
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersion = node --version
    Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "❌ Node.js not found. Please install from https://nodejs.org" -ForegroundColor Red
}

# Check Python
if (Get-Command python -ErrorAction SilentlyContinue) {
    $pythonVersion = python --version
    Write-Host "✅ Python: $pythonVersion" -ForegroundColor Green
} else {
    Write-Host "❌ Python not found. Please install from https://python.org" -ForegroundColor Red
}

Write-Host ""
Write-Host "⏳ Wait a moment..." -ForegroundColor Yellow
Start-Sleep -Seconds 2

# Start services
Write-Host "🎯 Starting services in new windows..." -ForegroundColor Cyan
Write-Host ""

# 1. Start AI Service
Start-Service -Name "AI Service" `
              -Path $aiServicePath `
              -Command "python" `
              -Args "app.py"

# 2. Start Webcam Service
Start-Service -Name "Webcam Service" `
              -Path $aiServicePath `
              -Command "python" `
              -Args "webcam_service.py"

# 3. Start Backend
Start-Service -Name "Backend" `
              -Path $backendPath `
              -Command "node" `
              -Args "server.js"

# 4. Start Frontend
Start-Service -Name "Frontend" `
              -Path $frontendPath `
              -Command "npm" `
              -Args "run dev"

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "🎯 All services started!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 Service URLs:" -ForegroundColor Magenta
Write-Host "  • Backend API:       http://localhost:5001" -ForegroundColor White
Write-Host "  • AI Service:        http://localhost:5000" -ForegroundColor White
Write-Host "  • Webcam Service:    http://localhost:5001/webcam" -ForegroundColor White
Write-Host "  • Frontend:          http://localhost:5173" -ForegroundColor White
Write-Host ""
Write-Host "💡 Quick Test:" -ForegroundColor Magenta
Write-Host "  curl http://localhost:5000/health" -ForegroundColor Gray
Write-Host "  curl http://localhost:5001/api/health" -ForegroundColor Gray
Write-Host ""
Write-Host "📚 Documentation:" -ForegroundColor Magenta
Write-Host "  Read WEBCAM_SETUP.md for complete usage guide" -ForegroundColor Gray
Write-Host ""
Write-Host "🛑 To stop all services:" -ForegroundColor Yellow
Write-Host "  Close each window or press Ctrl+C" -ForegroundColor Gray
Write-Host ""
