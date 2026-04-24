/**
 * webcamMonitor.js
 * Backend service that drives the Python webcam (port 5002) and
 * runs face-matching every 2 s using the DeepFace AI service (port 5000).
 *
 * Embedding pipeline (fixed):
 *   Python webcam service  →  /webcam/frame (raw base64 JPEG)
 *   DeepFace AI service    →  /process-frame (512-dim Facenet512 embeddings)
 *   MongoDB                →  compare against stored 512-dim embeddings
 */

const axios = require('axios');
const SearchCase   = require('../models/SearchCase');
const Alert        = require('../models/Alert');
const Camera       = require('../models/Camera');

const AI_URL     = process.env.AI_SERVICE_URL     || 'http://localhost:5000';
const WEBCAM_URL = process.env.WEBCAM_SERVICE_URL || 'http://localhost:5002';
const THRESHOLD  = 0.75;

let webcamMonitoringActive = false;
let monitorInterval        = null;
let io                     = null;

const setIO = (socketIO) => { io = socketIO; };

// ─── Cosine similarity for 512-dim DeepFace embeddings ────────────────────────
const cosineSimilarity = (a, b) => {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom ? dot / denom : 0;
};

// ─── Color similarity helper ───────────────────────────────────────────────────
const calculateColorSimilarity = (rgb1, rgb2) => {
  if (!rgb1 || !rgb2) return 0;
  const dist = Math.sqrt(
    Math.pow(rgb1[0] - rgb2[0], 2) +
    Math.pow(rgb1[1] - rgb2[1], 2) +
    Math.pow(rgb1[2] - rgb2[2], 2)
  );
  // Max distance in RGB space is sqrt(3 * 255^2) ≈ 441
  return Math.max(0, 1 - (dist / 441));
};

// ─── Webcam service control ───────────────────────────────────────────────────
const startWebcam = async (cameraIndex = 0) => {
  try {
    const res = await axios.post(
      `${WEBCAM_URL}/webcam/start`,
      { camera_index: cameraIndex },
      { timeout: 5000 }
    );
    console.log('✅ Webcam service started:', res.data);
    return true;
  } catch (err) {
    console.error(`❌ Failed to start webcam service at ${WEBCAM_URL}:`, err.message);
    return false;
  }
};

const stopWebcam = async () => {
  try {
    await axios.post(`${WEBCAM_URL}/webcam/stop`, {}, { timeout: 5000 });
    console.log('✅ Webcam service stopped');
    return true;
  } catch (err) {
    console.error('❌ Failed to stop webcam service:', err.message);
    return false;
  }
};

// ─── Core: grab frame → DeepFace embeddings → compare stored embeddings ───────
const processWebcamFrame = async () => {
  try {
    // Step 1: Get latest frame from Python webcam service as base64 JPEG
    const frameRes = await axios.get(`${WEBCAM_URL}/webcam/frame`, { timeout: 5000 });
    if (!frameRes.data.frame) return { processed: true, matches: 0 };

    // Step 2: Send frame to DeepFace AI service → 512-dim Facenet512 embeddings
    const aiRes = await axios.post(
      `${AI_URL}/process-frame`,
      { image: frameRes.data.frame },
      { timeout: 15000 }
    );
    const { faces_detected, embeddings } = aiRes.data;
    if (!faces_detected || !embeddings || embeddings.length === 0) {
      return { processed: true, matches: 0 };
    }

    console.log(`🔍 [WebcamMonitor] ${faces_detected} face(s) detected in frame`);

    // Step 3: Load active search cases with stored embeddings + clothing info
    const activeCases = await SearchCase.find({ status: 'searching' })
      .populate('missingPersonId', 'name photoUrl embedding caseNumber clothingInfo');

    let matchesFound = 0;

    for (const detected of embeddings) {
      for (const sc of activeCases) {
        const person = sc.missingPersonId;
        if (!person || !person.embedding || person.embedding.length === 0) continue;

        // Sanity: both must be 512-dim (Facenet512)
        if (detected.embedding.length !== person.embedding.length) {
          console.warn(`⚠️  Embedding size mismatch: detected=${detected.embedding.length}, stored=${person.embedding.length}. Re-generate embedding for ${person.name}.`);
          continue;
        }

        const similarity = cosineSimilarity(detected.embedding, person.embedding);
        const confidence = Math.round(similarity * 100);

        console.log(`📊 ${person.name}: ${confidence}% face similarity`);

        // ✨ NEW: Use hybrid matching (face + clothing)
        let finalConfidence = confidence;
        let clothingMatch = false;
        let clothingSimilarity = 0;
        let detectedColor = null;
        let matchType = 'face';

        // If person has clothing info, try clothing matching
        if (person.clothingInfo && person.clothingInfo.upperColor && person.clothingInfo.upperColor.rgb) {
          try {
            const clothingRes = await axios.post(
              `${AI_URL}/extract-clothing`,
              { image: frameRes.data.frame },
              { timeout: 10000 }
            );

            if (clothingRes.data.success && clothingRes.data.clothing) {
              const detectedClothing = clothingRes.data.clothing;
              detectedColor = detectedClothing.upper_color;

              // Compare colors
              const colorSim = calculateColorSimilarity(
                person.clothingInfo.upperColor.rgb,
                detectedColor.rgb
              );

              clothingSimilarity = colorSim;
              clothingMatch = colorSim > 0.65;

              // Hybrid score: 70% face + 30% clothing
              if (similarity >= THRESHOLD || clothingMatch) {
                const hybridScore = (similarity * 0.7) + (colorSim * 0.3);
                finalConfidence = Math.round(hybridScore * 100);
                matchType = clothingMatch ? 'hybrid' : 'face';

                console.log(`👕 Clothing: ${Math.round(colorSim * 100)}% | Hybrid: ${finalConfidence}%`);
              }
            }
          } catch (err) {
            console.warn('⚠️  Clothing extraction failed:', err.message);
            // Fall back to face matching only
          }
        }

        if (similarity >= THRESHOLD || clothingMatch) {
          matchesFound++;

          // Ensure webcam camera entry exists in DB
          let webcamCam = await Camera.findOne({ cameraId: 'WEBCAM_001' });
          if (!webcamCam) {
            webcamCam = await Camera.create({
              name: 'Laptop Webcam (Auto)',
              cameraId: 'WEBCAM_001',
              type: 'government',
              location: { type: 'Point', coordinates: [0, 0] },
              address: 'Laptop / Physical Webcam',
              rtspUrl: `${WEBCAM_URL}/webcam/stream`,
              status: 'active',
            });
          }

          const alert = await Alert.create({
            missingPersonId: person._id,
            cameraId: webcamCam._id,
            faceConfidence: confidence,
            faceSimilarity: similarity,
            clothingMatch,
            clothingSimilarity,
            detectedColor,
            confidenceScore: finalConfidence,
            matchType,
            location: { address: 'Laptop Webcam', lat: 0, lng: 0 },
          });

          await SearchCase.findByIdAndUpdate(sc._id, {
            $inc: { totalFramesAnalyzed: 1, totalMatchesFound: 1 },
          });

          const populatedAlert = await Alert.findById(alert._id)
            .populate('missingPersonId', 'name photoUrl caseNumber age gender category clothingInfo')
            .populate('cameraId', 'name address cameraId type');

          if (io) {
            io.emit('newAlert', populatedAlert);
            console.log(`🚨 ALERT: ${person.name} detected (${matchType}: ${finalConfidence}%)`);
          }
        }
      }
    }

    return { processed: true, matches: matchesFound };
  } catch (err) {
    // Suppress noisy "no frame / connection refused" logs
    const msg = err.message || '';
    if (!msg.includes('ECONNREFUSED') && !msg.includes('No frame') && !msg.includes('ETIMEDOUT')) {
      console.error('❌ webcamMonitor processFrame error:', msg);
    }
    return { processed: false, matches: 0 };
  }
};

// ─── Start / Stop monitor job ─────────────────────────────────────────────────
const startWebcamMonitorJob = () => {
  if (webcamMonitoringActive) {
    console.log('⚠️  Webcam monitor already running');
    return;
  }
  webcamMonitoringActive = true;

  monitorInterval = setInterval(async () => {
    try {
      const result = await processWebcamFrame();
      if (result.matches > 0) {
        console.log(`✅ Webcam monitor: ${result.matches} match(es) found`);
      }
    } catch (err) {
      console.error('Webcam monitor job error:', err.message);
    }
  }, 2000);

  console.log('🎥 Webcam monitor job started (every 2 s)');
  return monitorInterval;
};

const stopWebcamMonitorJob = async () => {
  webcamMonitoringActive = false;
  if (monitorInterval) {
    clearInterval(monitorInterval);
    monitorInterval = null;
  }
  await stopWebcam();
  console.log('🎥 Webcam monitor job stopped');
};

module.exports = {
  startWebcam,
  stopWebcam,
  processWebcamFrame,
  startWebcamMonitorJob,
  stopWebcamMonitorJob,
  setIO,
  get isMonitoring() { return webcamMonitoringActive; },
};
