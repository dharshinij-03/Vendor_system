/**
 * Proposal Controller
 */
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const Vendor = require('../models/Vendor');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');
const User = require('../models/User');

// @desc  Shortlisted proposals awaiting manager decision
// @route GET /api/proposals/shortlisted
// @access Manager, Procurement
exports.getShortlistedProposals = async (req, res, next) => {
  try {
    if (!['manager', 'procurement', 'admin'].includes(req.user.role)) {
      return next(new AppError('Not authorized', 403));
    }
    const proposals = await Proposal.find({ status: 'shortlisted' })
      .populate('requirement', 'title budget deadline status')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('shortlistedBy', 'name')
      .sort({ shortlistedAt: -1 });
    res.status(200).json({ success: true, count: proposals.length, proposals });
  } catch (err) {
    next(err);
  }
};

// @desc  Vendor's own proposals
// @route GET /api/proposals/my
// @access Vendor
exports.getMyProposals = async (req, res, next) => {
  try {
    if (req.user.role !== 'vendor') {
      return next(new AppError('Not authorized', 403));
    }
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor) return next(new AppError('Vendor profile not found', 404));
    const proposals = await Proposal.find({ vendor: vendor._id })
      .populate('requirement', 'title budget deadline status')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: proposals.length, proposals });
  } catch (err) {
    next(err);
  }
};

// @desc  Proposals for a specific requirement
// @route GET /api/proposals/requirement/:requirementId
// @access Manager, Procurement, Admin — all; Vendor — own only (approved requirement)
exports.getProposalsByRequirement = async (req, res, next) => {
  try {
    const { requirementId } = req.params;
    const requirement = await Requirement.findById(requirementId);
    if (!requirement) return next(new AppError('Requirement not found', 404));

    const filter = { requirement: requirementId };

    if (req.user.role === 'vendor') {
      if (requirement.status !== 'approved') {
        return next(new AppError('Requirement not accessible', 403));
      }
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return next(new AppError('Vendor profile not found', 404));
      filter.vendor = vendor._id;
    } else if (!['manager', 'procurement', 'admin'].includes(req.user.role)) {
      return next(new AppError('Not authorized', 403));
    }

    const proposals = await Proposal.find(filter)
      .populate('requirement', 'title budget deadline')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('shortlistedBy', 'name')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: proposals.length, proposals });
  } catch (err) {
    next(err);
  }
};

// @desc  Get all proposals
// @route GET /api/proposals
// @access Admin, Manager, Procurement, Vendor (own only)
exports.getProposals = async (req, res, next) => {
  try {
    const { status, requirementId, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (requirementId) filter.requirement = requirementId;

    // Vendors only see their own proposals
    if (req.user.role === 'vendor') {
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return next(new AppError('Vendor profile not found', 404));
      filter.vendor = vendor._id;
    }

    const total = await Proposal.countDocuments(filter);
    const proposals = await Proposal.find(filter)
      .populate('requirement', 'title budget deadline')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('shortlistedBy', 'name')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({ success: true, count: proposals.length, total, proposals });
  } catch (err) { next(err); }
};

// @desc  Submit proposal (Vendor)
// @route POST /api/proposals
// @access Vendor
exports.submitProposal = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor) return next(new AppError('Vendor profile not found', 404));
    if (vendor.status !== 'approved') {
      return next(new AppError('Your vendor registration must be approved before submitting proposals', 403));
    }

    const requirement = await Requirement.findById(req.body.requirement);
    if (!requirement || requirement.status !== 'approved') {
      return next(new AppError('Requirement not found or not accepting proposals', 404));
    }

    const proposal = await Proposal.create({
      ...req.body,
      vendor: vendor._id,
      status: 'pending',
    });

    // Notify procurement team
    const procurers = await User.find({ role: 'procurement', status: 'active' });
    for (const p of procurers) {
      await createNotification(
        p._id,
        'New Proposal Received',
        `${vendor.companyName} submitted a proposal for "${requirement.title}" at ₹${proposal.proposedPrice.toLocaleString()}`,
        'info', 'Proposal', proposal._id
      );
    }

    res.status(201).json({ success: true, message: 'Proposal submitted successfully', proposal });
  } catch (err) { next(err); }
};

// @desc  Shortlist proposal (Procurement → forward to Manager)
// @route PUT /api/proposals/:id/shortlist
// @access Procurement
exports.shortlistProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id name' } })
      .populate('requirement', 'title');

    if (!proposal) return next(new AppError('Proposal not found', 404));
    if (proposal.status !== 'pending') {
      return next(new AppError(`Proposal is already ${proposal.status}`, 400));
    }

    proposal.status = 'shortlisted';
    proposal.shortlistedBy = req.user._id;
    proposal.shortlistedAt = new Date();
    proposal.procurementNotes = req.body.notes || '';
    await proposal.save();

    // Notify Manager
    const managers = await User.find({ role: 'manager', status: 'active' });
    for (const mgr of managers) {
      await createNotification(
        mgr._id,
        'Proposal Shortlisted for Review',
        `Procurement shortlisted a proposal from ${proposal.vendor.companyName} for "${proposal.requirement.title}". Awaiting your final approval.`,
        'info', 'Proposal', proposal._id
      );
    }

    // Notify vendor
    await createNotification(
      proposal.vendor.user._id,
      'Proposal Shortlisted',
      `Your proposal for "${proposal.requirement.title}" has been shortlisted and forwarded to the Manager for final approval.`,
      'success', 'Proposal', proposal._id
    );

    res.status(200).json({ success: true, message: 'Proposal shortlisted', proposal });
  } catch (err) { next(err); }
};

// @desc  Approve proposal (Manager — final approval)
// @route PUT /api/proposals/:id/approve
// @access Manager
exports.approveProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id name' } })
      .populate('requirement', 'title');

    if (!proposal) return next(new AppError('Proposal not found', 404));
    if (proposal.status !== 'shortlisted') {
      return next(new AppError('Only shortlisted proposals can be approved', 400));
    }

    proposal.status = 'approved';
    proposal.approvedBy = req.user._id;
    proposal.approvedAt = new Date();
    await proposal.save();

    await createNotification(
      proposal.vendor.user._id,
      'Proposal Approved!',
      `Congratulations! Your proposal for "${proposal.requirement.title}" has been approved. An agreement will be generated shortly.`,
      'success', 'Proposal', proposal._id
    );

    res.status(200).json({ success: true, message: 'Proposal approved', proposal });
  } catch (err) { next(err); }
};

// @desc  Reject proposal (Manager)
// @route PUT /api/proposals/:id/reject
// @access Manager, Procurement
exports.rejectProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id' } })
      .populate('requirement', 'title');

    if (!proposal) return next(new AppError('Proposal not found', 404));

    if (req.user.role === 'manager' && proposal.status !== 'shortlisted') {
      return next(new AppError('Manager can only reject shortlisted proposals', 400));
    }
    if (req.user.role === 'procurement' && proposal.status !== 'pending') {
      return next(new AppError('Procurement can only reject proposals in pending review', 400));
    }

    proposal.status = 'rejected';
    proposal.rejectionReason = req.body.reason || 'Not selected';
    await proposal.save();

    await createNotification(
      proposal.vendor.user._id,
      'Proposal Not Selected',
      `Your proposal for "${proposal.requirement.title}" was not selected. ${proposal.rejectionReason}`,
      'danger', 'Proposal', proposal._id
    );

    res.status(200).json({ success: true, message: 'Proposal rejected', proposal });
  } catch (err) { next(err); }
};
