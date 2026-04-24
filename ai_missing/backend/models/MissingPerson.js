const mongoose = require('mongoose');

const missingPersonSchema = new mongoose.Schema({
  name: { type: String, required: true },
  age: { type: Number, required: true },
  gender: { type: String, enum: ['male', 'female', 'other'], required: true },
  category: { type: String, enum: ['child', 'disabled', 'elderly', 'other'], required: true },
  height: { type: Number }, // cm
  weight: { type: Number }, // kg
  complexion: { type: String, enum: ['fair', 'medium', 'dark'] },
  physicalDescription: { type: String },
  lastSeenLocation: {
    address: { type: String },
    lat: { type: Number },
    lng: { type: Number },
  },
  lastSeenDate: { type: Date },
  photoUrl: { type: String },
  embedding: { type: [Number], default: [] }, // FaceNet 512-dim vector
  
  // NEW: Clothing information
  clothingInfo: {
    upperColor: {
      hex: { type: String }, // e.g. "#FF0000"
      rgb: { type: [Number] }, // [255, 0, 0]
      name: { type: String } // "Red", "Blue", etc
    },
    lowerColor: {
      hex: { type: String },
      rgb: { type: [Number] },
      name: { type: String }
    },
    upperType: { type: String }, // "shirt", "jacket", "kurta"
    lowerType: { type: String }, // "pants", "skirt", "jeans"
    description: { type: String }, // "Red shirt with white stripes"
    confidence: { type: Number, default: 0.8 } // Color detection confidence
  },
  
  status: { type: String, enum: ['active', 'found', 'expired', 'inactive'], default: 'active' },
  expiryDate: { type: Date, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  foundAt: { type: Date },
  notes: { type: String },
  caseNumber: { type: String, unique: true },
}, { timestamps: true });

// Auto-generate case number (Mongoose 7+ async hook — no next())
missingPersonSchema.pre('save', async function () {
  if (!this.caseNumber) {
    const count = await mongoose.model('MissingPerson').countDocuments();
    this.caseNumber = `MP${new Date().getFullYear()}${String(count + 1).padStart(4, '0')}`;
  }
});

module.exports = mongoose.model('MissingPerson', missingPersonSchema);
