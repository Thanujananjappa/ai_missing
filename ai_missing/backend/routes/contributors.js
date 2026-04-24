const express = require('express');
const router = express.Router();
const Contributor = require('../models/Contributor');
const Camera = require('../models/Camera');
const auth = require('../middleware/auth');

// GET /api/contributors
router.get('/', auth, async (req, res) => {
  try {
    const contributors = await Contributor.find()
      .populate('cameras', 'name cameraId address status')
      .sort({ rewardPoints: -1 });
    res.json(contributors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/contributors - register contributor
router.post('/', auth, async (req, res) => {
  try {
    const contributor = await Contributor.create(req.body);
    res.status(201).json(contributor);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/contributors/:id/reward - add reward points
router.post('/:id/reward', auth, async (req, res) => {
  try {
    const { points = 10, reason } = req.body;
    const contributor = await Contributor.findByIdAndUpdate(req.params.id, {
      $inc: { rewardPoints: points },
    }, { new: true });
    res.json(contributor);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/contributors/:id
router.put('/:id', auth, async (req, res) => {
  try {
    const contributor = await Contributor.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(contributor);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
