#!/usr/bin/env node

/**
 * API Test Suite for AI Missing Person System
 * Tests all critical endpoints
 */

const axios = require('axios');
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

const log = {
  test: (name) => console.log(`\n${colors.cyan}🧪 Testing: ${name}${colors.reset}`),
  success: (msg) => console.log(`  ${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`  ${colors.red}❌ ${msg}${colors.reset}`),
  info: (msg) => console.log(`  ℹ️  ${msg}`),
};

const AI_URL = 'http://localhost:5000';
const WEBCAM_URL = 'http://localhost:5001';
const API_URL = 'http://localhost:5001/api';

// Mock token (replace with real token after login)
const TOKEN = 'your-jwt-token-here';

const tests = [];
let passed = 0;
let failed = 0;

async function test(name, fn) {
  tests.push({ name, fn });
}

// Test 1: AI Service Health
test('AI Service Health Check', async () => {
  try {
    const res = await axios.get(`${AI_URL}/health`, { timeout: 3000 });
    log.success(`AI Service healthy: ${JSON.stringify(res.data)}`);
    passed++;
  } catch (err) {
    log.error(`AI Service not responding: ${err.message}`);
    failed++;
  }
});

// Test 2: Webcam Service Health
test('Webcam Service Health Check', async () => {
  try {
    const res = await axios.get(`${WEBCAM_URL}/webcam/status`, { timeout: 3000 });
    log.success(`Webcam Service healthy: ${JSON.stringify(res.data)}`);
    passed++;
  } catch (err) {
    log.error(`Webcam Service not responding: ${err.message}`);
    failed++;
  }
});

// Test 3: Backend Health
test('Backend API Health Check', async () => {
  try {
    const res = await axios.get(`${API_URL}/health`, { timeout: 3000 });
    log.success(`Backend healthy: ${JSON.stringify(res.data)}`);
    passed++;
  } catch (err) {
    log.error(`Backend not responding: ${err.message}`);
    failed++;
  }
});

// Test 4: Webcam Start
test('Start Webcam Capture', async () => {
  try {
    const res = await axios.post(`${WEBCAM_URL}/webcam/start`, {}, { timeout: 5000 });
    log.success(`Webcam started: ${res.data.message}`);
    passed++;
  } catch (err) {
    log.error(`Failed to start webcam: ${err.message}`);
    failed++;
  }
});

// Test 5: Detect faces in current frame
test('Detect Faces in Webcam Frame', async () => {
  try {
    const res = await axios.get(`${WEBCAM_URL}/webcam/detect`, { timeout: 10000 });
    log.success(`Detection result: ${res.data.faces_detected} face(s) detected`);
    if (res.data.faces_detected > 0) {
      log.info(`Face confidence: ${(res.data.faces[0].confidence * 100).toFixed(2)}%`);
    }
    passed++;
  } catch (err) {
    log.error(`Detection failed: ${err.message}`);
    failed++;
  }
});

// Test 6: Test Face Comparison
test('Face Embedding Comparison', async () => {
  try {
    // Generate two dummy embeddings
    const emb1 = Array(128).fill(0).map(() => Math.random() * 2 - 1);
    const emb2 = emb1.map(v => v + (Math.random() * 0.1 - 0.05)); // Similar embedding
    
    const res = await axios.post(`${AI_URL}/compare-faces`, 
      { embedding1: emb1, embedding2: emb2 },
      { timeout: 5000 }
    );
    log.success(`Embedding comparison: ${(res.data.similarity * 100).toFixed(2)}% similarity`);
    log.info(`Match result: ${res.data.match ? 'MATCH' : 'NO MATCH'}`);
    passed++;
  } catch (err) {
    log.error(`Comparison failed: ${err.message}`);
    failed++;
  }
});

// Test 7: Webcam Stop
test('Stop Webcam Capture', async () => {
  try {
    const res = await axios.post(`${WEBCAM_URL}/webcam/stop`, {}, { timeout: 5000 });
    log.success(`Webcam stopped: ${res.data.message}`);
    passed++;
  } catch (err) {
    log.error(`Failed to stop webcam: ${err.message}`);
    failed++;
  }
});

// Run all tests
async function runTests() {
  console.log(`\n${colors.cyan}${'='.repeat(50)}${colors.reset}`);
  console.log(`${colors.cyan}🧪 API Test Suite - AI Missing Person System${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(50)}${colors.reset}\n`);

  for (const { name, fn } of tests) {
    log.test(name);
    try {
      await fn();
    } catch (err) {
      log.error(`Unexpected error: ${err.message}`);
      failed++;
    }
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Summary
  console.log(`\n${colors.cyan}${'='.repeat(50)}${colors.reset}`);
  console.log(`${colors.cyan}📊 Test Results${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(50)}${colors.reset}`);
  console.log(`${colors.green}✅ Passed: ${passed}${colors.reset}`);
  console.log(`${colors.red}❌ Failed: ${failed}${colors.reset}`);
  console.log(`📈 Total: ${passed + failed}\n`);

  if (failed === 0) {
    console.log(`${colors.green}🎉 All tests passed! System is ready.${colors.reset}\n`);
  } else {
    console.log(`${colors.yellow}⚠️  Some tests failed. Check service configurations.${colors.reset}\n`);
  }
}

runTests().catch(console.error);
