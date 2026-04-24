const mongoose = require('mongoose');

const contributorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  rewardPoints: { type: Number, default: 0 },
  totalMatches: { type: Number, default: 0 },
  cameras: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Camera' }],
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Contributor', contributorSchema);
