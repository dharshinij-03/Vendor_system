/**
 * Evaluation Model
 * KPI-based scoring of vendors post-project
 */
const mongoose = require('mongoose');

const evaluationSchema = new mongoose.Schema({
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true,
  },
  agreement: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Agreement',
  },
  // KPI Scores (0-100)
  qualityScore: {
    type: Number,
    required: true,
    min: 0, max: 100,
  },
  deliveryScore: {
    type: Number,
    required: true,
    min: 0, max: 100,
  },
  costScore: {
    type: Number,
    required: true,
    min: 0, max: 100,
  },
  serviceScore: {
    type: Number,
    required: true,
    min: 0, max: 100,
  },
  // Auto-calculated
  averageScore: {
    type: Number,
  },
  notes: { type: String },
  evaluatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

// Auto-calculate average before saving
evaluationSchema.pre('save', function (next) {
  this.averageScore = parseFloat(
    ((this.qualityScore + this.deliveryScore + this.costScore + this.serviceScore) / 4).toFixed(2)
  );
  next();
});

module.exports = mongoose.model('Evaluation', evaluationSchema);
