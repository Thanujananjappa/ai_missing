const express = require('express');
const router  = express.Router();
const axios   = require('axios');
const auth    = require('../middleware/auth');
const Alert      = require('../models/Alert');
const Camera     = require('../models/Camera');
const SearchCase = require('../models/SearchCase');
const {
  startWebcam, stopWebcam,
  startWebcamMonitorJob, stopWebcamMonitorJob,
  isMonitoring,
} = require('../services/webcamMonitor');

const AI_URL     = process.env.AI_SERVICE_URL     || 'http://localhost:5000';
const WEBCAM_URL = process.env.WEBCAM_SERVICE_URL || 'http://localhost:5002';
const THRESHOLD  = 0.75;

// ─── Cosine similarity ────────────────────────────────────────────────────────
const cosineSim = (a, b) => {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom ? dot / denom : 0;
};

// ─── POST /api/webcam/scan-frame ──────────────────────────────────────────────
// Browser sends a base64 JPEG frame → AI extracts 512-dim embeddings →
// compared against every active search case → alerts created for matches.
router.post('/scan-frame', auth, async (req, res) => {
  try {
    const { frame, source = 'browser' } = req.body; // source: 'browser' or 'phone'
    if (!frame) return res.status(400).json({ error: 'frame (base64 image) is required' });

    console.log(`📹 [${source}] Scanning frame...`);

    // 1. Send frame to DeepFace AI service
    let aiResult;
    try {
      const aiRes = await axios.post(
        `${AI_URL}/process-frame`,
        { image: frame },
        { timeout: 15000 }
      );
      aiResult = aiRes.data;
    } catch (aiErr) {
      const msg = aiErr.code === 'ECONNREFUSED'
        ? 'AI service is offline. Run: python project/ai-service/app.py'
        : aiErr.message;
      console.error(`❌ AI Error: ${msg}`);
      return res.status(503).json({ error: msg });
    }

    const { faces_detected = 0, embeddings = [] } = aiResult;
    console.log(`   ✓ Faces detected: ${faces_detected}`);

    // Always load active search cases (even if no faces detected)
    const activeCases = await SearchCase.find({ status: 'searching' })
      .populate('missingPersonId', 'name photoUrl embedding caseNumber age gender clothingInfo');
    
    console.log(`   ✓ Active search cases found: ${activeCases.length}`);

    if (!faces_detected || embeddings.length === 0) {
      console.log(`   ℹ️  No faces found in frame`);
      return res.json({ 
        faces_detected: 0, 
        matches: [], 
        alerts_created: 0, 
        all_faces: [],
        active_cases: activeCases.length  // Include this even when no faces
      });
    }

    // 2. Load active search cases with stored embeddings + clothing info (already loaded above)
    // Skip the second load since we did it above

    const matches = [];
    const allFaces = embeddings.map(e => ({ facial_area: e.facial_area || e.facialArea || {} }));

    for (const detected of embeddings) {
      console.log(`\n📊 Detected embedding dimensions: ${detected.embedding.length}`);
      for (const sc of activeCases) {
        const person = sc.missingPersonId;
        if (!person) {
          console.log(`   ⚠️  SearchCase has no person`);
          continue;
        }
        if (!person.embedding || person.embedding.length === 0) {
          console.log(`   ⚠️  Person "${person.name}" has NO EMBEDDING STORED - CANNOT MATCH!`);
          continue;
        }

        // Guard against dimension mismatch (stored embedding must be 512-dim)
        if (detected.embedding.length !== person.embedding.length) {
          console.log(`   ⚠️  Dimension mismatch: detected=${detected.embedding.length}, stored=${person.embedding.length}`);
          continue;
        }

        const similarity = cosineSim(detected.embedding, person.embedding);
        const confidence = Math.round(similarity * 100);
        console.log(`   ✓ Comparing with "${person.name}": ${confidence}% (threshold: 75%)`);
        
        // DEBUG: Show if below threshold
        if (similarity < THRESHOLD) {
          console.log(`      ℹ️ Below threshold (${(similarity * 100).toFixed(2)}% < 75%)`);
        }
        
        // ✨ NEW: Check for hybrid match (face + clothing)
        let clothingMatch = false;
        let clothingSimilarity = 0;
        let detectedColor = null;
        let matchType = 'face';
        let finalConfidence = confidence;

        // Try clothing matching if available
        if (person.clothingInfo && person.clothingInfo.upperColor && person.clothingInfo.upperColor.rgb) {
          console.log(`   📍 Person has clothing info: ${person.clothingInfo.upperColor.name}`);
          try {
            const clothingRes = await axios.post(
              `${AI_URL}/extract-clothing`,
              { image: frame },
              { timeout: 10000 }
            );

            if (clothingRes.data.success && clothingRes.data.clothing) {
              const clothing = clothingRes.data.clothing;
              detectedColor = clothing.upper_color;
              clothingSimilarity = calculateColorSimilarity(
                person.clothingInfo.upperColor.rgb,
                clothing.upper_color.rgb
              );
              clothingMatch = clothingSimilarity > 0.65;
              console.log(`   👕 Detected color: ${clothing.upper_color.name} (${Math.round(clothingSimilarity * 100)}% match)`);
              console.log(`      Expected: ${person.clothingInfo.upperColor.name}`);

              // Hybrid score: 70% face + 30% clothing
              if (similarity >= THRESHOLD || clothingMatch) {
                const hybridScore = (similarity * 0.7) + (clothingSimilarity * 0.3);
                finalConfidence = Math.round(hybridScore * 100);
                matchType = clothingMatch ? 'hybrid' : 'face';
                console.log(`   ✨ HYBRID SCORE: ${finalConfidence}% (Face: ${confidence}% + Clothing: ${Math.round(clothingSimilarity * 100)}%)`);
              }
            } else {
              console.log(`   ℹ️  Clothing extraction failed or no clothing detected`);
            }
          } catch (err) {
            // Fallback to face matching if clothing extraction fails
            console.log(`   ⚠️  Clothing extraction error: ${err.message}`);
          }
        } else {
          if (person.clothingInfo) {
            console.log(`   ℹ️  Person has clothing info but missing upperColor.rgb`);
          }
        }

        if (similarity >= THRESHOLD || clothingMatch) {
          console.log(`🎯 MATCH FOUND: ${person.name} - ${finalConfidence}% (${matchType})`);
          matches.push({
            personId:             person._id,
            name:                 person.name,
            caseNumber:           person.caseNumber,
            photoUrl:             person.photoUrl || null,
            age:                  person.age,
            gender:               person.gender,
            faceConfidence:       confidence,
            clothingMatch,
            clothingSimilarity,
            detectedColor,
            finalConfidence,
            matchType,
            similarity:           Math.round(similarity * 10000) / 10000,
            facialArea:           detected.facial_area || detected.facialArea || null,
          });
        }
      }
    }

    // 3. Create DB alerts + increment counters for each match
    const io = req.app.get('io');
    let alertsCreated = 0;
    const cameraName = source === 'phone' ? 'Phone Camera' : 'Browser Webcam';
    const cameraId = source === 'phone' ? 'PHONE_CAM_001' : 'BROWSER_CAM_001';

    for (const m of matches) {
      // Upsert the camera document once
      let cam = await Camera.findOne({ cameraId: cameraId });
      if (!cam) {
        cam = await Camera.create({
          name:     `${cameraName} (Live Scan)`,
          cameraId: cameraId,
          type:     'government',
          location: { type: 'Point', coordinates: [0, 0] },
          address:  `${cameraName} Live Scan`,
          status:   'active',
        });
      }

      const alert = await Alert.create({
        missingPersonId:     m.personId,
        cameraId:            cam._id,
        faceConfidence:      m.faceConfidence,
        faceSimilarity:      m.similarity,
        clothingMatch:       m.clothingMatch,
        clothingSimilarity:  m.clothingSimilarity,
        detectedColor:       m.detectedColor,
        confidenceScore:     m.finalConfidence,
        matchType:           m.matchType,
        location:            { address: `${cameraName} Live Scan`, lat: 0, lng: 0 },
      });
      alertsCreated++;

      // Update search case stats
      const sc = await SearchCase.findOne({ missingPersonId: m.personId, status: 'searching' });
      if (sc) {
        await SearchCase.findByIdAndUpdate(sc._id, {
          $inc: { totalFramesAnalyzed: 1, totalMatchesFound: 1 },
        });
      }

      // Emit real-time alert via Socket.io
      if (io) {
        const populated = await Alert.findById(alert._id)
          .populate('missingPersonId', 'name photoUrl caseNumber age gender category clothingInfo')
          .populate('cameraId',        'name address cameraId type');
        io.emit('newAlert', populated);
        console.log(`🚨 ${m.matchType.toUpperCase()} ALERT: ${m.name} — ${m.finalConfidence}% match`);
      }
    }

    console.log(`   ✓ Alerts created: ${alertsCreated}`);
    return res.json({
      faces_detected,
      matches,
      alerts_created: alertsCreated,
      active_cases: activeCases.length,
      all_faces:      allFaces,   // for canvas overlay in frontend
    });
  } catch (err) {
    console.error('scan-frame error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── Helper: Color similarity ─────────────────────────────────────────────────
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

// ─── POST /api/webcam/start — start Python webcam service ────────────────────
router.post('/start', auth, async (req, res) => {
  try {
    const ok = await startWebcam(req.body?.camera_index || 0);
    if (ok) return res.json({ status: 'started' });
    res.status(500).json({ error: 'Failed to start webcam service' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── POST /api/webcam/stop ────────────────────────────────────────────────────
router.post('/stop', auth, async (req, res) => {
  try {
    await stopWebcam();
    res.json({ status: 'stopped' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── POST /api/webcam/monitor/start ──────────────────────────────────────────
router.post('/monitor/start', auth, async (req, res) => {
  try {
    if (isMonitoring) {
      return res.json({ status: 'already-running', monitoring: true });
    }
    const webcamStarted = await startWebcam(req.body?.camera_index || 0);
    if (!webcamStarted) {
      return res.status(500).json({
        error: `Cannot connect to webcam service at ${WEBCAM_URL}. ` +
               'Run: python project/ai-service/webcam_service.py'
      });
    }
    startWebcamMonitorJob();
    res.json({
      status: 'monitoring-started',
      message: 'Webcam monitoring active — checking every 2 s.',
      monitoring: true,
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── POST /api/webcam/monitor/stop ───────────────────────────────────────────
router.post('/monitor/stop', auth, async (req, res) => {
  try {
    await stopWebcamMonitorJob();
    res.json({ status: 'monitoring-stopped', monitoring: false });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── GET /api/webcam/status ───────────────────────────────────────────────────
router.get('/status', auth, async (req, res) => {
  try {
    const statusRes = await axios
      .get(`${WEBCAM_URL}/webcam/status`, { timeout: 3000 })
      .catch(() => null);
    res.json({
      monitoring: isMonitoring,
      webcam:     statusRes?.data || { error: 'Webcam service not responding' },
      services: {
        aiService:     AI_URL,
        webcamService: WEBCAM_URL,
      },
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
