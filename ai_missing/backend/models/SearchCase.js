const mongoose = require('mongoose');

const searchCaseSchema = new mongoose.Schema({
  missingPersonId: { type: mongoose.Schema.Types.ObjectId, ref: 'MissingPerson', required: true },
  status: { type: String, enum: ['searching', 'paused', 'completed', 'expired'], default: 'searching' },
  startedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
  searchRadius: { type: Number, default: 2000 }, // meters
  centerPoint: {
    lat: { type: Number },
    lng: { type: Number },
    address: { type: String },
  },
  triggeredCameras: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Camera' }],
  totalFramesAnalyzed: { type: Number, default: 0 },
  totalMatchesFound: { type: Number, default: 0 },
  startedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('SearchCase', searchCaseSchema);
