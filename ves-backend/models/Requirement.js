/**
 * Requirement Model
 * Created by Procurement; live for vendors once status is approved (set on create)
 */
const mongoose = require('mongoose');

const requirementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title too long'],
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
  },
  budget: {
    type: Number,
    required: [true, 'Budget is required'],
    min: [0, 'Budget must be positive'],
  },
  deadline: {
    type: Date,
    required: [true, 'Deadline is required'],
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'closed'],
    default: 'pending',
  },
  category: { type: String },
  attachments: [{ type: String }], // File URLs
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  rejectedAt: { type: Date },
  rejectionReason: { type: String },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Requirement', requirementSchema);
