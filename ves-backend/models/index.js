const mongoose = require('mongoose');

// ─── AGREEMENT ────────────────────────────────────────────────────────────────
const AgreementSchema = new mongoose.Schema({
  proposal:    { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true },
  requirement: { type: mongoose.Schema.Types.ObjectId, ref: 'Requirement', required: true },
  vendor:      { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  finalPrice:  { type: Number, required: true },
  termsAndConditions: { type: String, required: true },
  paymentTerms:  { type: String, required: true }, // "Net 30", "Milestone-based"
  deliveryTerms: { type: String, required: true },
  validityDate:  { type: Date, required: true },
  status: {
    type: String,
    enum: ['draft','sent','accepted','negotiation','finalized','expired'],
    default: 'draft'
  },
  vendorResponse: { type: String, enum: ['pending','accepted','negotiate'], default: 'pending' },
  negotiationNotes: String,
  generatedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  finalizedAt:  Date,
}, { timestamps: true });

// ─── PAYMENT ──────────────────────────────────────────────────────────────────
const PaymentSchema = new mongoose.Schema({
  agreement:     { type: mongoose.Schema.Types.ObjectId, ref: 'Agreement' },
  vendor:        { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  amount:        { type: Number, required: true, min: 0 },
  paymentDate:   { type: Date, required: true },
  transactionId: { type: String, required: true, unique: true },
  method: {
    type: String,
    enum: ['Wire Transfer','Bank Transfer','Cheque','UPI','Online'],
    required: true
  },
  status: { type: String, enum: ['pending','completed','failed'], default: 'pending' },
  notes:         String,
  recordedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

// ─── EVALUATION ───────────────────────────────────────────────────────────────
const EvaluationSchema = new mongoose.Schema({
  vendor:      { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  agreement:   { type: mongoose.Schema.Types.ObjectId, ref: 'Agreement' },
  evaluatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // KPI scores (0-100)
  quality:  { type: Number, required: true, min: 0, max: 100 },
  delivery: { type: Number, required: true, min: 0, max: 100 },
  cost:     { type: Number, required: true, min: 0, max: 100 },
  service:  { type: Number, required: true, min: 0, max: 100 },
  average:  { type: Number }, // auto-calculated
  comments: String,
}, { timestamps: true });

// Auto-calculate average before save
EvaluationSchema.pre('save', function(next) {
  this.average = Math.round((this.quality + this.delivery + this.cost + this.service) / 4);
  next();
});

// ─── NOTIFICATION ─────────────────────────────────────────────────────────────
const NotificationSchema = new mongoose.Schema({
  recipient:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message:    { type: String, required: true },
  type: {
    type: String,
    enum: ['vendor','requirement','proposal','agreement','payment','evaluation','system'],
    default: 'system'
  },
  relatedId:  mongoose.Schema.Types.ObjectId,
  relatedModel: String,
  read:       { type: Boolean, default: false },
  readAt:     Date,
}, { timestamps: true });

module.exports = {
  Agreement:    mongoose.model('Agreement', AgreementSchema),
  Payment:      mongoose.model('Payment', PaymentSchema),
  Evaluation:   mongoose.model('Evaluation', EvaluationSchema),
  Notification: mongoose.model('Notification', NotificationSchema),
};
