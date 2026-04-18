/**
 * Requirement Controller
 */
const Requirement = require('../models/Requirement');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');
const User = require('../models/User');

/** Strip fields procurement must not set via generic update body */
function sanitizeRequirementBody(body) {
  const b = { ...body };
  delete b.status;
  delete b.approvedBy;
  delete b.approvedAt;
  delete b.createdBy;
  delete b.rejectedAt;
  delete b.rejectionReason;
  return b;
}

// @desc  Pending requirements (Manager: all pending; Procurement: own pending)
// @route GET /api/requirements/pending
// @access Manager, Procurement
exports.getPendingRequirements = async (req, res, next) => {
  try {
    if (!['manager', 'procurement'].includes(req.user.role)) {
      return next(new AppError('Not authorized', 403));
    }
    const filter = { status: 'pending' };
    if (req.user.role === 'procurement') {
      filter.createdBy = req.user._id;
    }
    const requirements = await Requirement.find(filter)
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: requirements.length, requirements });
  } catch (err) {
    next(err);
  }
};

// @desc  Approved requirements (for vendor browse & reporting)
// @route GET /api/requirements/approved
// @access Private
exports.getApprovedRequirements = async (req, res, next) => {
  try {
    const requirements = await Requirement.find({ status: 'approved' })
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: requirements.length, requirements });
  } catch (err) {
    next(err);
  }
};

// @desc  Get all requirements
// @route GET /api/requirements
// @access Private (filtered by role)
exports.getRequirements = async (req, res, next) => {
  try {
    const { status, priority, page = 1, limit = 20 } = req.query;
    const filter = {};

    // Vendors only see approved requirements
    if (req.user.role === 'vendor') filter.status = 'approved';
    else if (status) filter.status = status;

    if (priority) filter.priority = priority;

    const total = await Requirement.countDocuments(filter);
    const requirements = await Requirement.find(filter)
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({ success: true, count: requirements.length, total, requirements });
  } catch (err) { next(err); }
};

// @desc  Get single requirement
// @route GET /api/requirements/:id
// @access Private
exports.getRequirement = async (req, res, next) => {
  try {
    const req_ = await Requirement.findById(req.params.id)
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name');
    if (!req_) return next(new AppError('Requirement not found', 404));
    // Vendors only see approved
    if (req.user.role === 'vendor' && req_.status !== 'approved') {
      return next(new AppError('Requirement not accessible', 403));
    }
    res.status(200).json({ success: true, requirement: req_ });
  } catch (err) { next(err); }
};

// @desc  Create requirement (Procurement)
// @route POST /api/requirements
// @access Procurement
exports.createRequirement = async (req, res, next) => {
  try {
    const requirement = await Requirement.create({
      ...sanitizeRequirementBody(req.body),
      createdBy: req.user._id,
      status: 'pending',
    });

    const managers = await User.find({ role: 'manager', status: 'active' });
    for (const mgr of managers) {
      await createNotification(
        mgr._id,
        'New Requirement Awaiting Approval',
        `Procurement created a new requirement: "${requirement.title}" with budget ₹${requirement.budget.toLocaleString()}`,
        'info',
        'Requirement',
        requirement._id
      );
    }

    res.status(201).json({
      success: true,
      message: 'Requirement created and sent for manager approval',
      requirement,
    });
  } catch (err) { next(err); }
};

// @desc  Update requirement (Procurement — own records while pending/draft)
// @route PUT /api/requirements/:id
// @access Procurement
exports.updateRequirement = async (req, res, next) => {
  try {
    let req_ = await Requirement.findById(req.params.id);
    if (!req_) return next(new AppError('Requirement not found', 404));
    if (req_.createdBy.toString() !== req.user.id) {
      return next(new AppError('You can only edit requirements you created', 403));
    }
    if (!['pending', 'draft'].includes(req_.status)) {
      return next(new AppError('Cannot edit a requirement that is already approved/rejected/closed', 400));
    }
    const body = sanitizeRequirementBody(req.body);
    req_ = await Requirement.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
    res.status(200).json({ success: true, requirement: req_ });
  } catch (err) { next(err); }
};

// @desc  Approve requirement (Manager)
// @route PUT /api/requirements/:id/approve
// @access Manager
exports.approveRequirement = async (req, res, next) => {
  try {
    const req_ = await Requirement.findById(req.params.id).populate('createdBy', '_id name');
    if (!req_) return next(new AppError('Requirement not found', 404));
    if (!['pending', 'draft'].includes(req_.status)) {
      return next(new AppError('Only pending or draft requirements can be approved', 400));
    }

    req_.status = 'approved';
    req_.approvedBy = req.user._id;
    req_.approvedAt = new Date();
    await req_.save();

    // Notify procurement who created it
    await createNotification(
      req_.createdBy._id,
      'Requirement Approved',
      `Your requirement "${req_.title}" has been approved by the Manager and is now live for vendors.`,
      'success', 'Requirement', req_._id
    );

    res.status(200).json({ success: true, message: 'Requirement approved', requirement: req_ });
  } catch (err) { next(err); }
};

// @desc  Reject requirement (Manager)
// @route PUT /api/requirements/:id/reject
// @access Manager
exports.rejectRequirement = async (req, res, next) => {
  try {
    const req_ = await Requirement.findById(req.params.id).populate('createdBy', '_id');
    if (!req_) return next(new AppError('Requirement not found', 404));
    if (!['pending', 'draft'].includes(req_.status)) {
      return next(new AppError('Only pending or draft requirements can be rejected', 400));
    }

    req_.status = 'rejected';
    req_.rejectionReason = req.body.reason || 'Does not meet criteria';
    req_.rejectedAt = new Date();
    await req_.save();

    await createNotification(
      req_.createdBy._id,
      'Requirement Rejected',
      `Your requirement "${req_.title}" was rejected. Reason: ${req_.rejectionReason}`,
      'danger', 'Requirement', req_._id
    );

    res.status(200).json({ success: true, message: 'Requirement rejected', requirement: req_ });
  } catch (err) { next(err); }
};

// @desc  Delete requirement
// @route DELETE /api/requirements/:id
// @access Procurement, Vendor (approved only; if pending/draft only)
exports.deleteRequirement = async (req, res, next) => {
  try {
    // Check if vendor is approved
    if (req.user.role === 'vendor') {
      const vendor = await require('../models/Vendor').findOne({ user: req.user._id });
      if (!vendor || vendor.status !== 'approved') {
        return next(new AppError('Only approved vendors can delete requirements', 403));
      }
    }

    const req_ = await Requirement.findById(req.params.id);
    if (!req_) return next(new AppError('Requirement not found', 404));
    if (req_.createdBy.toString() !== req.user.id) {
      return next(new AppError('You can only delete requirements you created', 403));
    }
    if (req_.status === 'approved') {
      return next(new AppError('Cannot delete an approved requirement', 400));
    }
    await req_.deleteOne();
    res.status(200).json({ success: true, message: 'Requirement deleted' });
  } catch (err) { next(err); }
};
