/**
 * Payment Controller
 */
const Payment = require('../models/Payment');
const Agreement = require('../models/Agreement');
const { AppError } = require('../middleware/errorHandler');

// @desc  Get all payments
// @route GET /api/payments
// @access Admin, Manager, Procurement, Vendor (own)
exports.getPayments = async (req, res, next) => {
  try {
    const filter = {};
    const { status, agreementId } = req.query;
    if (status) filter.status = status;
    if (agreementId) filter.agreement = agreementId;

    if (req.user.role === 'vendor') {
      const Vendor = require('../models/Vendor');
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return next(new AppError('Vendor not found', 404));
      filter.vendor = vendor._id;
    }

    const payments = await Payment.find(filter)
      .populate('agreement', 'finalPrice status')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('recordedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: payments.length, payments });
  } catch (err) { next(err); }
};

// @desc  Record a payment
// @route POST /api/payments
// @access Procurement, Manager
exports.recordPayment = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.body.agreement);
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (agreement.status !== 'active') {
      return next(new AppError('Payments can only be recorded against active agreements', 400));
    }

    const payment = await Payment.create({
      ...req.body,
      vendor: agreement.vendor,
      recordedBy: req.user._id,
      status: req.body.transactionId ? 'completed' : 'pending',
      paymentDate: req.body.transactionId ? new Date() : null,
    });

    res.status(201).json({ success: true, message: 'Payment recorded', payment });
  } catch (err) { next(err); }
};

// @desc  Update payment status
// @route PUT /api/payments/:id
// @access Procurement, Manager
exports.updatePayment = async (req, res, next) => {
  try {
    const payment = await Payment.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!payment) return next(new AppError('Payment not found', 404));
    res.status(200).json({ success: true, payment });
  } catch (err) { next(err); }
};

// @desc  Get payment summary for an agreement
// @route GET /api/payments/summary/:agreementId
// @access Private
exports.getPaymentSummary = async (req, res, next) => {
  try {
    const payments = await Payment.find({ agreement: req.params.agreementId });
    const total = payments.reduce((s, p) => s + p.amount, 0);
    const paid = payments.filter(p => p.status === 'completed').reduce((s, p) => s + p.amount, 0);
    const pending = total - paid;
    res.status(200).json({ success: true, summary: { total, paid, pending, count: payments.length } });
  } catch (err) { next(err); }
};
