const express = require('express');
const router = express.Router();
const Camera = require('../models/Camera');
const auth = require('../middleware/auth');

// GET /api/cameras
router.get('/', auth, async (req, res) => {
  try {
    const cameras = await Camera.find().populate('contributorId', 'name phone rewardPoints');
    res.json(cameras);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cameras/nearby?lat=&lng=&radius=
router.get('/nearby', auth, async (req, res) => {
  try {
    const { lat, lng, radius = 2000 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: 'lat and lng required' });

    const cameras = await Camera.find({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseInt(radius),
        },
      },
    }).populate('contributorId', 'name phone');

    res.json(cameras);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/cameras - register new camera
router.post('/', auth, async (req, res) => {
  try {
    const { name, lat, lng, address, type, rtspUrl, snapshotUrl, contributorId } = req.body;
    const camera = await Camera.create({
      name, address, type, rtspUrl, snapshotUrl, contributorId,
      location: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
    });
    res.status(201).json(camera);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/cameras/:id
router.put('/:id', auth, async (req, res) => {
  try {
    const cam = await Camera.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(cam);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/cameras/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await Camera.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
