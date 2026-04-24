const cron = require('node-cron');
const SearchCase = require('../models/SearchCase');
const MissingPerson = require('../models/MissingPerson');
const Camera = require('../models/Camera');
const Alert = require('../models/Alert');
const { matchFaceFromUrl, checkAIHealth } = require('./aiService');

let io = null;
const setIO = (socketIO) => { io = socketIO; };

// ─── Auto-Expiry Job: runs every hour ────────────────────────────────────────
const startExpiryJob = () => {
  cron.schedule('0 * * * *', async () => {
    try {
      const now = new Date();
      const expiredCases = await SearchCase.find({ status: 'searching', expiresAt: { $lt: now } });

      for (const sc of expiredCases) {
        sc.status = 'expired';
        await sc.save();

        await MissingPerson.findByIdAndUpdate(sc.missingPersonId, { status: 'expired' });

        // Release all triggered cameras
        await Camera.updateMany(
          { triggeredFor: sc.missingPersonId },
          { $pull: { triggeredFor: sc.missingPersonId }, isTriggered: false, status: 'active' }
        );

        if (io) io.emit('caseExpired', { personId: sc.missingPersonId, caseId: sc._id });
      }

      if (expiredCases.length > 0) {
        console.log(`⏰ Auto-expired ${expiredCases.length} search case(s)`);
      }
    } catch (err) {
      console.error('❌ Expiry job error:', err.message);
    }
  });
  console.log('⏱️  Search expiry cron job started (hourly)');
};

// ─── Camera Scan Job: runs every 5 minutes ───────────────────────────────────
const startScanJob = () => {
  cron.schedule('*/5 * * * *', async () => {
    // First check if AI service is up
    const aiUp = await checkAIHealth();
    if (!aiUp) {
      console.log('⚠️  Scan skipped — AI service offline. Start: python ai-service/app.py');
      return;
    }

    try {
      const activeCases = await SearchCase.find({ status: 'searching' })
        .populate({ path: 'missingPersonId', select: 'name embedding status caseNumber' })
        .populate({ path: 'triggeredCameras', select: 'name cameraId snapshotUrl rtspUrl address location' });

      for (const sc of activeCases) {
        if (!sc.missingPersonId || sc.missingPersonId.status === 'found') continue;
        if (!sc.missingPersonId.embedding || sc.missingPersonId.embedding.length === 0) {
          console.log(`⏩ Skipping ${sc.missingPersonId.name} — no face embedding stored`);
          continue;
        }

        for (const cam of sc.triggeredCameras) {
          // Determine the URL to scan — prefer snapshotUrl, fall back to rtspUrl
          const scanUrl = cam.snapshotUrl || cam.rtspUrl;
          if (!scanUrl) {
            console.log(`⏩ Skipping ${cam.cameraId} — no snapshot/RTSP URL configured`);
            continue;
          }

          try {
            const result = await matchFaceFromUrl(scanUrl, sc.missingPersonId.embedding, 0.75);

            // Update scan stats
            await SearchCase.findByIdAndUpdate(sc._id, { $inc: { totalFramesAnalyzed: 1 } });

            console.log(`📸 ${cam.cameraId} → ${sc.missingPersonId.name}: ${result.confidence}% (${result.facesChecked} face(s) detected)`);

            if (result.found) {
              // Create alert
              const alert = await Alert.create({
                missingPersonId: sc.missingPersonId._id,
                cameraId: cam._id,
                confidenceScore: result.confidence,
                matchType: 'face',
                location: {
                  address: cam.address,
                  lat: cam.location?.coordinates?.[1],
                  lng: cam.location?.coordinates?.[0],
                },
              });

              await SearchCase.findByIdAndUpdate(sc._id, { $inc: { totalMatchesFound: 1 } });

              const populatedAlert = await Alert.findById(alert._id)
                .populate('missingPersonId', 'name photoUrl caseNumber age gender category')
                .populate('cameraId', 'name address cameraId type');

              // Real-time alert via Socket.io
              if (io) {
                io.emit('newAlert', populatedAlert);
                console.log(`🚨 ALERT SENT: ${sc.missingPersonId.name} — ${result.confidence}% match at ${cam.name || cam.cameraId}`);
              }
            }
          } catch (camErr) {
            console.error(`❌ Camera ${cam.cameraId} scan failed: ${camErr.message}`);
          }
        }
      }
    } catch (err) {
      console.error('❌ Scan job error:', err.message);
    }
  });
  console.log('🔍 Camera scan job started (every 5 min) — requires AI service');
};

module.exports = { startExpiryJob, startScanJob, setIO };
