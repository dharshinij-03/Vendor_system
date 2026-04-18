/**
 * Agreement Controller
 */
const Agreement = require('../models/Agreement');
const Proposal = require('../models/Proposal');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');

// @desc  Get all agreements
// @route GET /api/agreements
// @access Admin, Manager, Procurement, Vendor (own)
exports.getAgreements = async (req, res, next) => {
  try {
    const filter = {};
    const { status } = req.query;
    if (status) filter.status = status;

    if (req.user.role === 'vendor') {
      const Vendor = require('../models/Vendor');
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return next(new AppError('Vendor not found', 404));
      filter.vendor = vendor._id;
    }

    const agreements = await Agreement.find(filter)
      .populate('requirement', 'title budget deadline')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('createdBy', 'name')
      .populate('finalizedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: agreements.length, agreements });
  } catch (err) { next(err); }
};

// @desc  Create agreement after proposal approval (Procurement)
// @route POST /api/agreements
// @access Procurement
exports.createAgreement = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.body.proposal)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id' } })
      .populate('requirement', 'title');

    if (!proposal) return next(new AppError('Proposal not found', 404));
    if (proposal.status !== 'approved') {
      return next(new AppError('Agreement can only be created for approved proposals', 400));
    }

    const existing = await Agreement.findOne({ proposal: proposal._id });
    if (existing) return next(new AppError('Agreement already exists for this proposal', 400));

    const agreement = await Agreement.create({
      ...req.body,
      proposal: proposal._id,
      requirement: proposal.requirement._id,
      vendor: proposal.vendor._id,
      createdBy: req.user._id,
      status: 'sent',
    });

    // Notify vendor
    await createNotification(
      proposal.vendor.user._id,
      'Agreement Ready for Review',
      `An agreement for "${proposal.requirement.title}" has been generated. Please review and accept or request negotiation.`,
      'info', 'Agreement', agreement._id
    );

    res.status(201).json({ success: true, message: 'Agreement created', agreement });
  } catch (err) { next(err); }
};

// @desc  Vendor accepts or requests negotiation
// @route PUT /api/agreements/:id/vendor-action
// @access Vendor
exports.vendorAction = async (req, res, next) => {
  try {
    const { action, negotiationNote } = req.body; // action: 'accept' | 'negotiate'
    const agreement = await Agreement.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });

    if (!agreement) return next(new AppError('Agreement not found', 404));

    // Verify this vendor owns this agreement
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor || agreement.vendor._id.toString() !== vendor._id.toString()) {
      return next(new AppError('Not authorized', 403));
    }

    if (action === 'accept') {
      agreement.status = 'active';
      agreement.vendorAction = 'accepted';
      agreement.vendorSignedAt = new Date();
    } else if (action === 'negotiate') {
      agreement.status = 'negotiating';
      agreement.vendorAction = 'negotiation_requested';
      agreement.negotiationNote = negotiationNote;
    } else {
      return next(new AppError('Invalid action. Use accept or negotiate', 400));
    }

    await agreement.save();

    // Notify Managers
    const User = require('../models/User');
    const managers = await User.find({ role: 'manager', status: 'active' });
    for (const mgr of managers) {
      await createNotification(
        mgr._id,
        action === 'accept' ? 'Agreement Accepted by Vendor' : 'Vendor Requested Negotiation',
        action === 'accept'
          ? `The vendor has accepted the agreement. It is now active.`
          : `The vendor has requested negotiation. Note: ${negotiationNote}`,
        action === 'accept' ? 'success' : 'warning',
        'Agreement', agreement._id
      );
    }

    res.status(200).json({ success: true, message: `Agreement ${action}ed`, agreement });
  } catch (err) { next(err); }
};

// @desc  Manager finalizes/terminates agreement after negotiation
// @route PUT /api/agreements/:id/finalize
// @access Manager
exports.finalizeAgreement = async (req, res, next) => {
  try {
    const { action } = req.body; // 'finalize' | 'terminate'
    const agreement = await Agreement.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });

    if (!agreement) return next(new AppError('Agreement not found', 404));

    agreement.status = action === 'finalize' ? 'active' : 'terminated';
    agreement.finalizedBy = req.user._id;
    agreement.finalizedAt = new Date();
    await agreement.save();

    await createNotification(
      agreement.vendor.user._id,
      action === 'finalize' ? 'Agreement Finalized' : 'Agreement Terminated',
      action === 'finalize'
        ? 'The agreement has been finalized by the Manager. Work can now commence.'
        : 'The agreement has been terminated by the Manager.',
      action === 'finalize' ? 'success' : 'danger',
      'Agreement', agreement._id
    );

    res.status(200).json({ success: true, message: `Agreement ${action}d`, agreement });
  } catch (err) { next(err); }
};
