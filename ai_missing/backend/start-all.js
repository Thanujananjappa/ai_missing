#!/usr/bin/env node

/**
 * Integrated Startup Manager
 * Starts all services for AI Missing Person Detection System
 * 
 * Services to start:
 * 1. MongoDB (if using local)
 * 2. Python AI Service (Face Detection & Embeddings)
 * 3. Python Webcam Service (Laptop Camera Capture)
 * 4. Node.js Backend Server (Express + Socket.io)
 * 5. React Frontend (Vite dev server)
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

const log = {
  info: (msg) => console.log(`${colors.cyan}ℹ️  ${msg}${colors.reset}`),
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  service: (service, msg) => console.log(`${colors.magenta}[${service}]${colors.reset} ${msg}`),
};

let services = [];

function startService(name, command, args, cwd, env = {}) {
  log.info(`Starting ${name}...`);

  const service = spawn(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  });

  service.on('exit', (code) => {
    log.warn(`${name} exited with code ${code}`);
  });

  service.on('error', (err) => {
    log.error(`${name} error: ${err.message}`);
  });

  services.push({ name, process: service });
  log.success(`${name} started`);

  return service;
}

function stopAllServices() {
  log.warn('Stopping all services...');
  services.forEach(({ name, process: proc }) => {
    log.info(`Stopping ${name}...`);
    if (proc && !proc.killed) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', proc.pid, '/f']);
      } else {
        proc.kill('SIGTERM');
      }
    }
  });
  process.exit(0);
}

// Handle graceful shutdown
process.on('SIGINT', stopAllServices);
process.on('SIGTERM', stopAllServices);

async function main() {
  log.info('================================');
  log.info('🚀 AI Missing Person System - Complete Startup');
  log.info('================================\n');

  const projectRoot = path.join(__dirname, '..');
  const backendRoot = __dirname;
  const frontendRoot = path.join(projectRoot, 'project');
  const aiServiceRoot = path.join(frontendRoot, 'ai-service');
  const pythonCommand = process.env.PYTHON || 'python';

  if (!fs.existsSync(aiServiceRoot)) {
    throw new Error(`AI service folder not found: ${aiServiceRoot}`);
  }

  if (!fs.existsSync(frontendRoot)) {
    throw new Error(`Frontend folder not found: ${frontendRoot}`);
  }

  // Step 1: Start AI Service (Python Flask - Face Detection)
  log.info('\n--- Starting AI Service ---');
  log.info(`Using Python command: ${pythonCommand}`);
  log.info('Install requirements: pip install -r requirements.txt');

  try {
    startService(
      'AI Service (Port 5000)',
      pythonCommand,
      ['app.py'],
      aiServiceRoot,
      { FLASK_ENV: 'production' }
    );
    log.success('AI Service will start on http://localhost:5000');
  } catch (err) {
    log.error(`Failed to start AI Service: ${err.message}`);
    log.warn('Make sure Python is installed and in PATH');
  }

  // Step 2: Start Webcam Service (Python Flask - Webcam Capture)
  log.info('\n--- Starting Webcam Service ---');
  log.info('This service captures frames from your laptop camera');

  try {
    startService(
      'Webcam Service (Port 5002)',
      pythonCommand,
      ['webcam_service.py'],
      aiServiceRoot,
      { FLASK_ENV: 'production' }
    );
    log.success('Webcam Service will start on http://localhost:5002');
  } catch (err) {
    log.error(`Failed to start Webcam Service: ${err.message}`);
    log.warn('Webcam Service is optional - you can start it manually');
  }

  // Small delay before starting Node services
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // Step 3: Start Backend Server (Node.js Express)
  log.info('\n--- Starting Backend Server ---');
  log.info('Ensure Node.js is installed: node --version');
  log.info('Install dependencies: npm install');

  try {
    startService(
      'Backend Server (Port 5001)',
      'node',
      ['server.js'],
      backendRoot,
      {
        NODE_ENV: 'development',
        PORT: 5001,
        AI_SERVICE_URL: 'http://localhost:5000',
        WEBCAM_SERVICE_URL: 'http://localhost:5001',
      }
    );
    log.success('Backend Server will start on http://localhost:5001');
  } catch (err) {
    log.error(`Failed to start Backend Server: ${err.message}`);
  }

  // Step 4: Start Frontend (React + Vite)
  log.info('\n--- Starting Frontend ---');
  log.info('Starting Vite dev server on http://localhost:5173');

  try {
    startService(
      'Frontend (Port 5173)',
      'npm',
      ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'],
      frontendRoot
    );
    log.success('Frontend will start on http://localhost:5173');
  } catch (err) {
    log.error(`Failed to start Frontend: ${err.message}`);
  }

  log.info('\n================================');
  log.info('🎯 All Services Starting...');
  log.info('================================\n');

  log.info('📋 Service URLs:');
  log.info('  • Backend API:       http://localhost:5001');
  log.info('  • AI Service:        http://localhost:5000');
  log.info('  • Webcam Service:    http://localhost:5002');
  log.info('  • Frontend:          http://localhost:5173');
  log.info('\n⚙️  Next Steps:');
  log.info('  1. Wait 5-10 seconds for services to fully start');
  log.info('  2. Open the frontend in your browser');
  log.info('  3. Register a missing person');
  log.info('  4. Start a search case');
  log.info('  5. Trigger webcam monitoring via API or UI');
  log.info('\n📡 Quick Test with curl:');
  log.info('   curl http://localhost:5000/health');
  log.info('   curl http://localhost:5001/api/health');
  log.info('\n💡 To trigger webcam monitoring:');
  log.info('   POST http://localhost:5001/api/webcam/monitor/start');
  log.info('   (Include Authorization header)');
  log.info('\n⏹️  Press Ctrl+C to stop all services\n');
}

main().catch((err) => {
  log.error(`Fatal error: ${err.message}`);
  process.exit(1);
});
