/**
 * Agreement Model
 * Generated after proposal approval
 */
const mongoose = require('mongoose');

const agreementSchema = new mongoose.Schema({
  proposal: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Proposal',
    required: true,
    unique: true,
  },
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
  finalPrice: {
    type: Number,
    required: [true, 'Final price is required'],
  },
  termsAndConditions: {
    type: String,
    required: [true, 'Terms are required'],
  },
  paymentTerms: { type: String, required: true },
  deliveryTerms: { type: String, required: true },
  validityDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ['draft', 'sent', 'negotiating', 'active', 'completed', 'terminated', 'pending_manager', 'finalized'],
    default: 'sent',
  },
  /** Digital Agreement Module — null/undefined = classic agreement only */
  workflowStatus: {
    type: String,
    enum: ['draft', 'pending_vendor', 'negotiation', 'accepted_vendor', 'pending_manager', 'finalized', 'rejected_manager'],
  },
  version: { type: Number, default: 1 },
  history: [
    {
      at: { type: Date, default: Date.now },
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      role: { type: String },
      action: { type: String },
      notes: { type: String, default: '' },
      metadata: { type: mongoose.Schema.Types.Mixed },
    },
  ],
  executionTimeline: { type: String, default: '' },
  assignedManager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  digitalAcknowledgement: {
    confirmed: { type: Boolean, default: false },
    acceptedAt: { type: Date },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  isLocked: { type: Boolean, default: false },
  // Vendor action
  vendorAction: {
    type: String,
    enum: ['pending', 'accepted', 'negotiation_requested'],
    default: 'pending',
  },
  negotiationNote: { type: String },
  vendorSignedAt: { type: Date },
  // Manager finalization
  finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  finalizedAt: { type: Date },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Agreement', agreementSchema);
