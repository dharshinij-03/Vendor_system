/**
 * Vendor Model
 * Linked to a User with role=vendor
 */
const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  companyName: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true,
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['IT Infrastructure', 'Software', 'Logistics', 'Construction', 'Consulting', 'Manufacturing', 'Other'],
  },
  description: { type: String, trim: true },
  website: { type: String },
  phone: { type: String },
  country: { type: String, default: 'India' },
  address: { type: String },
  gstin: { type: String },         // Tax registration
  registrationDoc: { type: String }, // File URL
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'inactive'],
    default: 'pending',
  },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  rejectionReason: { type: String },
  kpiScore: { type: Number, default: null }, // Calculated average from evaluations
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Virtual: total proposals count
vendorSchema.virtual('proposalCount', {
  ref: 'Proposal',
  localField: '_id',
  foreignField: 'vendor',
  count: true,
});

module.exports = mongoose.model('Vendor', vendorSchema);
