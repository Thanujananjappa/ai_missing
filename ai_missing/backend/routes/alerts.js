const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');
const auth = require('../middleware/auth');

// GET /api/alerts
router.get('/', auth, async (req, res) => {
  try {
    const { status, personId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (personId) filter.missingPersonId = personId;

    const alerts = await Alert.find(filter)
      .populate('missingPersonId', 'name photoUrl caseNumber category age gender')
      .populate('cameraId', 'name address cameraId type')
      .populate('reviewedBy', 'name badgeNumber')
      .sort({ createdAt: -1 });

    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/alerts/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.id)
      .populate('missingPersonId')
      .populate('cameraId')
      .populate('reviewedBy', 'name');
    if (!alert) return res.status(404).json({ error: 'Not found' });
    res.json(alert);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/alerts/:id - review alert + provide feedback for model learning
router.patch('/:id', auth, async (req, res) => {
  try {
    const { status, notes, isAccurate, improvementSuggestion } = req.body;
    
    // Store feedback for model learning
    const updateData = {
      status, notes,
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
    };
    
    // If feedback provided, store it for model improvement
    if (isAccurate !== undefined) {
      updateData.feedback = {
        isAccurate,
        feedbackAt: new Date(),
        improvementSuggestion: improvementSuggestion || 'No suggestion provided',
      };
      const feedbackType = isAccurate ? '✅ ACCURATE' : '❌ FALSE POSITIVE';
      console.log(`📊 MODEL LEARNING FEEDBACK: ${feedbackType}`);
      console.log(`   Suggestion: ${improvementSuggestion || 'None'}`);
      console.log(`   This helps improve future matches!`);
    }
    
    const alert = await Alert.findByIdAndUpdate(req.params.id, updateData, { new: true })
      .populate('missingPersonId', 'name photoUrl caseNumber')
      .populate('cameraId', 'name address')
      .populate('reviewedBy', 'name');
    
    res.json(alert);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/alerts/feedback/stats - get feedback statistics for model learning
router.get('/feedback/stats', auth, async (req, res) => {
  try {
    const total = await Alert.countDocuments();
    const withFeedback = await Alert.countDocuments({ 'feedback.isAccurate': { $exists: true } });
    const accurate = await Alert.countDocuments({ 'feedback.isAccurate': true });
    const falsePositives = await Alert.countDocuments({ 'feedback.isAccurate': false });
    
    const feedbackRecords = await Alert.find({ 'feedback.isAccurate': { $exists: true } })
      .select('feedback missingPersonId clothingMatch matchType')
      .populate('missingPersonId', 'name');
    
    res.json({
      totalAlerts: total,
      withFeedback,
      accurate,
      falsePositives,
      accuracy: withFeedback > 0 ? Math.round((accurate / withFeedback) * 100) : 0,
      feedbackRecords: feedbackRecords.map(a => ({
        personName: a.missingPersonId?.name,
        isAccurate: a.feedback?.isAccurate,
        suggestion: a.feedback?.improvementSuggestion,
        clothingMatched: a.clothingMatch,
        matchType: a.matchType,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
