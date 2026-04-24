# Pre-Flight Check - Verify System is Ready
# Windows PowerShell version

Write-Host "================================" -ForegroundColor Cyan
Write-Host "✅ AI Missing Person System - Pre-Flight Check" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

$checks_passed = 0
$checks_failed = 0

function Check {
    param(
        [string]$Name,
        [scriptblock]$TestBlock
    )
    
    Write-Host "🔍 Checking: $Name" -ForegroundColor Yellow
    
    try {
        $result = & $TestBlock
        if ($result) {
            Write-Host "  ✅ PASS" -ForegroundColor Green
            $script:checks_passed++
        } else {
            Write-Host "  ❌ FAIL" -ForegroundColor Red
            $script:checks_failed++
        }
    } catch {
        Write-Host "  ❌ ERROR: $_" -ForegroundColor Red
        $script:checks_failed++
    }
    Write-Host ""
}

# Check Node.js
Check "Node.js Installation" {
    $nodeVersion = & node --version 2>$null
    if ($nodeVersion) {
        Write-Host "    Version: $nodeVersion"
        return $true
    }
    Write-Host "    ℹ️  Install from https://nodejs.org"
    return $false
}

# Check Python
Check "Python Installation" {
    $pythonVersion = & python --version 2>$null
    if ($pythonVersion) {
        Write-Host "    Version: $pythonVersion"
        return $true
    }
    Write-Host "    ℹ️  Install from https://python.org"
    return $false
}

# Check npm
Check "npm Package Manager" {
    $npmVersion = & npm --version 2>$null
    if ($npmVersion) {
        Write-Host "    Version: $npmVersion"
        return $true
    }
    return $false
}

# Check pip (Python package manager)
Check "pip Package Manager" {
    $pipVersion = & pip --version 2>$null
    if ($pipVersion) {
        Write-Host "    Version: $pipVersion"
        return $true
    }
    return $false
}

# Check backend node_modules
Check "Backend Dependencies (npm install run?)" {
    $backendPath = Join-Path (Split-Path $PSScriptRoot) "backend"
    $nodeModulesPath = Join-Path $backendPath "node_modules"
    
    if (Test-Path $nodeModulesPath) {
        $moduleCount = (Get-ChildItem $nodeModulesPath -Directory | Measure-Object).Count
        Write-Host "    Found $moduleCount packages"
        return $true
    }
    Write-Host "    ℹ️  Run: cd backend && npm install"
    return $false
}

# Check project node_modules
Check "Frontend Dependencies (npm install run?)" {
    $projectPath = Join-Path (Split-Path $PSScriptRoot) "project"
    $nodeModulesPath = Join-Path $projectPath "node_modules"
    
    if (Test-Path $nodeModulesPath) {
        $moduleCount = (Get-ChildItem $nodeModulesPath -Directory | Measure-Object).Count
        Write-Host "    Found $moduleCount packages"
        return $true
    }
    Write-Host "    ℹ️  Run: cd project && npm install"
    return $false
}

# Check Python packages
Check "Python AI Dependencies Installed" {
    $pythonCmd = @'
import sys
try:
    import cv2
    import numpy as np
    import mtcnn
    import tensorflow
    print("All packages found")
    exit(0)
except ImportError as e:
    print(f"Missing: {e}")
    exit(1)
'@
    
    $result = & python -c $pythonCmd 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "    $result"
        return $true
    } else {
        Write-Host "    ⚠️  Missing packages"
        Write-Host "    ℹ️  Run: pip install -r project/ai-service/requirements.txt"
        return $false
    }
}

# Check MongoDB connection
Check "MongoDB Connection" {
    $mongoCheck = @'
try:
    from pymongo import MongoClient
    client = MongoClient('mongodb://localhost:27017', serverSelectionTimeoutMS=1000)
    client.admin.command('ping')
    print("Connected to MongoDB")
    exit(0)
except:
    print("Cannot connect to MongoDB")
    exit(1)
'@
    
    $result = & python -c $mongoCheck 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "    $result"
        return $true
    } else {
        Write-Host "    ⚠️  MongoDB not accessible"
        Write-Host "    ℹ️  Start MongoDB or configure connection"
        return $false
    }
}

# Check port availability
Check "Port 5000 Available (AI Service)" {
    $connection = New-Object System.Net.Sockets.TcpClient -ErrorAction SilentlyContinue
    $result = $connection.ConnectAsync("localhost", 5000).Wait(1000)
    $connection.Dispose()
    
    if ($result) {
        Write-Host "    ⚠️  Port 5000 already in use"
        return $false
    }
    Write-Host "    Port 5000 is free"
    return $true
}

Check "Port 5001 Available (Backend/Webcam)" {
    $connection = New-Object System.Net.Sockets.TcpClient -ErrorAction SilentlyContinue
    $result = $connection.ConnectAsync("localhost", 5001).Wait(1000)
    $connection.Dispose()
    
    if ($result) {
        Write-Host "    ⚠️  Port 5001 already in use"
        return $false
    }
    Write-Host "    Port 5001 is free"
    return $true
}

Check "Port 5173 Available (Frontend)" {
    $connection = New-Object System.Net.Sockets.TcpClient -ErrorAction SilentlyContinue
    $result = $connection.ConnectAsync("localhost", 5173).Wait(1000)
    $connection.Dispose()
    
    if ($result) {
        Write-Host "    ⚠️  Port 5173 already in use"
        return $false
    }
    Write-Host "    Port 5173 is free"
    return $true
}

# Check webcam availability
Check "Webcam Hardware Available" {
    $webcamCheck = @'
import cv2
camera = cv2.VideoCapture(0)
if camera.isOpened():
    print("Webcam detected")
    camera.release()
    exit(0)
else:
    print("No webcam found")
    exit(1)
'@
    
    $result = & python -c $webcamCheck 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "    $result"
        Write-Host "    ✨ Ready for real-time monitoring!"
        return $true
    } else {
        Write-Host "    ❌ $result"
        Write-Host "    ℹ️  Connect USB camera or enable built-in webcam"
        return $false
    }
}

# Summary
Write-Host "================================" -ForegroundColor Cyan
Write-Host "📊 Summary" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host "✅ Passed: $checks_passed" -ForegroundColor Green
Write-Host "❌ Failed: $checks_failed" -ForegroundColor Red
Write-Host "📈 Total:  $($checks_passed + $checks_failed)" -ForegroundColor White
Write-Host ""

if ($checks_failed -eq 0) {
    Write-Host "🎉 All checks passed! System is ready." -ForegroundColor Green
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "  1. cd backend && node start-all.js" -ForegroundColor White
    Write-Host "  2. Wait for all services to start (5-10 sec)" -ForegroundColor White
    Write-Host "  3. Open http://localhost:5173 in browser" -ForegroundColor White
    Write-Host "  4. Follow the QUICK_START.md guide" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host "⚠️  Some checks failed. Please fix issues above." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "For help:" -ForegroundColor Yellow
    Write-Host "  - Read IMPLEMENTATION_SUMMARY.md" -ForegroundColor White
    Write-Host "  - Read WEBCAM_SETUP.md" -ForegroundColor White
    Write-Host ""
}

Write-Host "Press Enter to exit..." -ForegroundColor Gray
Read-Host
