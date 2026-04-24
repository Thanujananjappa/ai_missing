const express = require('express');
const router = express.Router();
const SearchCase = require('../models/SearchCase');
const MissingPerson = require('../models/MissingPerson');
const Camera = require('../models/Camera');
const auth = require('../middleware/auth');
const { getCamerasInRadius } = require('../services/geofence');

// 🔍 DEBUG: List all search cases
router.get('/debug/all-search-cases', async (req, res) => {
  try {
    const cases = await SearchCase.find()
      .populate('missingPersonId', 'name')
      .populate('startedBy', 'name');
    res.json({
      total: cases.length,
      cases: cases.map(c => ({
        id: c._id,
        personName: c.missingPersonId?.name,
        status: c.status,
        createdAt: c.createdAt,
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/search/:personId - get search case for person
router.get('/:personId', auth, async (req, res) => {
  try {
    const sc = await SearchCase.findOne({ missingPersonId: req.params.personId })
      .populate('triggeredCameras', 'name cameraId address status location')
      .populate('startedBy', 'name badgeNumber');
    res.json(sc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/search/start/:personId - start search agent
router.post('/start/:personId', auth, async (req, res) => {
  try {
    const person = await MissingPerson.findById(req.params.personId);
    if (!person) return res.status(404).json({ error: 'Person not found' });

    const { lat, lng, address, radius = 2000, days = 7 } = req.body;
    const centerLat = lat || person.lastSeenLocation?.lat || 13.0827;
    const centerLng = lng || person.lastSeenLocation?.lng || 80.2707;

    // Find nearby cameras within radius
    const cameras = await getCamerasInRadius(centerLat, centerLng, radius);

    // Trigger those cameras
    const cameraIds = cameras.map(c => c._id);
    await Camera.updateMany({ _id: { $in: cameraIds } }, {
      $addToSet: { triggeredFor: person._id },
      isTriggered: true, status: 'triggered',
    });

    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    // Upsert search case
    const sc = await SearchCase.findOneAndUpdate(
      { missingPersonId: person._id },
      {
        status: 'searching',
        startedAt: new Date(),
        expiresAt,
        searchRadius: radius,
        centerPoint: { lat: centerLat, lng: centerLng, address: address || person.lastSeenLocation?.address },
        triggeredCameras: cameraIds,
        startedBy: req.user._id,
      },
      { upsert: true, new: true }
    ).populate('triggeredCameras', 'name cameraId address');

    // Activate person
    await MissingPerson.findByIdAndUpdate(person._id, { status: 'active', expiryDate: expiresAt });

    res.json({ searchCase: sc, triggeredCameras: cameras.length, message: `Search started. ${cameras.length} camera(s) triggered in ${radius}m radius.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/search/stop/:personId - pause search
router.post('/stop/:personId', auth, async (req, res) => {
  try {
    const sc = await SearchCase.findOneAndUpdate(
      { missingPersonId: req.params.personId },
      { status: 'paused' },
      { new: true }
    );
    await Camera.updateMany({ triggeredFor: req.params.personId }, {
      $pull: { triggeredFor: req.params.personId },
      isTriggered: false, status: 'active',
    });
    res.json(sc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/search/renew/:personId - extend expiry
router.post('/renew/:personId', auth, async (req, res) => {
  try {
    const { days = 7 } = req.body;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const sc = await SearchCase.findOneAndUpdate(
      { missingPersonId: req.params.personId },
      { status: 'searching', expiresAt },
      { new: true }
    );
    await MissingPerson.findByIdAndUpdate(req.params.personId, { status: 'active', expiryDate: expiresAt });
    res.json({ searchCase: sc, message: `Search renewed for ${days} more day(s).` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
