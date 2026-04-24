const mongoose = require('mongoose');

const cameraSchema = new mongoose.Schema({
  name: { type: String, required: true },
  cameraId: { type: String, unique: true },
  type: { type: String, enum: ['government', 'contributor'], default: 'government' },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  address: { type: String },
  rtspUrl: { type: String },       // Real RTSP stream (production cameras)
  snapshotUrl: { type: String },   // HTTP snapshot URL — used by AI for face scanning
                                   // Format: http://camera-ip/snapshot.jpg  OR any image URL for demo
  status: { type: String, enum: ['active', 'offline', 'triggered'], default: 'active' },
  contributorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contributor' },
  lastChecked: { type: Date, default: Date.now },
  isTriggered: { type: Boolean, default: false },
  triggeredFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MissingPerson' }],
}, { timestamps: true });

cameraSchema.index({ location: '2dsphere' });

// Auto-generate camera ID (Mongoose 7+ async hook — no next())
cameraSchema.pre('save', async function () {
  if (!this.cameraId) {
    const count = await mongoose.model('Camera').countDocuments();
    this.cameraId = `CAM${String(count + 1).padStart(4, '0')}`;
  }
});

module.exports = mongoose.model('Camera', cameraSchema);
