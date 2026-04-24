const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  missingPersonId: { type: mongoose.Schema.Types.ObjectId, ref: 'MissingPerson', required: true },
  cameraId: { type: mongoose.Schema.Types.ObjectId, ref: 'Camera', required: true },
  
  // Face matching scores
  faceConfidence: { type: Number }, // 0-100, face recognition score
  faceSimilarity: { type: Number }, // 0-1, raw similarity score
  
  // Clothing matching scores (NEW)
  clothingMatch: { type: Boolean, default: false },
  clothingSimilarity: { type: Number }, // 0-1, color similarity score
  detectedColor: {
    hex: { type: String },
    rgb: { type: [Number] },
    name: { type: String }
  },
  
  // Hybrid score
  confidenceScore: { type: Number, required: true }, // 0-100, final combined score
  matchType: { type: String, enum: ['face', 'clothing', 'hybrid'], default: 'face' },
  
  location: {
    address: { type: String },
    lat: { type: Number },
    lng: { type: Number },
  },
  screenshotUrl: { type: String },
  frameTimestamp: { type: Date, default: Date.now },
  status: { type: String, enum: ['new', 'reviewed', 'false_positive', 'confirmed'], default: 'new' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date },
  notes: { type: String },
  feedback: {
    isAccurate: { type: Boolean },
    feedbackAt: { type: Date },
    improvementSuggestion: { type: String },
  },
}, { timestamps: true });

module.exports = mongoose.model('Alert', alertSchema);
