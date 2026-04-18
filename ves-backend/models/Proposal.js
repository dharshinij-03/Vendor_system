/**
 * Proposal Model
 * Submitted by Vendor, evaluated by Procurement, approved by Manager
 */
const mongoose = require('mongoose');

const proposalSchema = new mongoose.Schema({
  requirement: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Requirement',
    required: true,
  },
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true,
  },
  proposedPrice: {
    type: Number,
    required: [true, 'Proposed price is required'],
    min: [0, 'Price must be positive'],
  },
  timeline: {
    type: String,
    required: [true, 'Timeline is required'],
  },
  technicalDetails: {
    type: String,
    required: [true, 'Technical details are required'],
  },
  methodology: { type: String },
  teamSize: { type: Number },
  attachments: [{ type: String }],
  status: {
    type: String,
    enum: ['pending', 'shortlisted', 'approved', 'rejected', 'withdrawn'],
    default: 'pending',
  },
  // Procurement evaluation notes
  procurementNotes: { type: String },
  shortlistedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  shortlistedAt: { type: Date },
  // Manager decision
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  rejectionReason: { type: String },
}, {
  timestamps: true,
});

// One vendor can submit only one proposal per requirement
proposalSchema.index({ requirement: 1, vendor: 1 }, { unique: true });

module.exports = mongoose.model('Proposal', proposalSchema);
