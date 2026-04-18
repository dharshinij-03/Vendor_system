const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema(
  {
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
    procurementUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    managerUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
    progressNote: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    /** Post-agreement workspace extensions */
    meetings: [
      {
        title: { type: String, required: true, trim: true },
        startsAt: { type: Date, required: true },
        endsAt: { type: Date, required: true },
        agenda: { type: String, default: '' },
        meetLink: { type: String, default: '' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
          type: String,
          enum: ['scheduled', 'completed', 'cancelled'],
          default: 'scheduled',
        },
      },
    ],
    submissions: [
      {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '' },
        fileUrl: { type: String, default: '' },
        submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
          type: String,
          enum: ['submitted', 'under_review', 'accepted', 'revision_requested'],
          default: 'submitted',
        },
        submittedAt: { type: Date, default: Date.now },
        reviewedAt: { type: Date },
        reviewNote: { type: String, default: '' },
      },
    ],
    deliveryMilestones: [
      {
        label: { type: String, required: true },
        dueDate: { type: Date },
        completed: { type: Boolean, default: false },
        completedAt: { type: Date },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Workspace', workspaceSchema);
