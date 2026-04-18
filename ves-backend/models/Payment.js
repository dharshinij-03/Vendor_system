/**
 * Payment Model
 * Tracks payments against agreements
 */
const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  agreement: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Agreement',
    required: true,
  },
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true,
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [1, 'Amount must be positive'],
  },
  paymentDate: { type: Date },
  method: {
    type: String,
    enum: ['Bank Transfer', 'Cheque', 'NEFT', 'RTGS', 'UPI', 'DD', 'Other'],
    required: true,
  },
  transactionId: { type: String, trim: true },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'pending',
  },
  notes: { type: String },
  milestone: { type: String }, // e.g. "Advance", "Milestone 1", "Final"
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Payment', paymentSchema);
