/**
 * Vendor Controller
 */
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');

// @desc  Current vendor's profile (by JWT user)
// @route GET /api/vendors/me
// @access Vendor
exports.getMyVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user._id }).populate('user', 'name email phone');
    if (!vendor) return next(new AppError('Vendor profile not found', 404));
    res.status(200).json({ success: true, vendor });
  } catch (err) {
    next(err);
  }
};

// @desc  Get all vendors
// @route GET /api/vendors
// @access Admin, Manager, Procurement
exports.getVendors = async (req, res, next) => {
  try {
    const { status, category, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;

    const total = await Vendor.countDocuments(filter);
    const vendors = await Vendor.find(filter)
      .populate('user', 'name email phone lastLogin')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({ success: true, count: vendors.length, total, vendors });
  } catch (err) { next(err); }
};

// @desc  Get vendor profile (also used by the vendor themselves)
// @route GET /api/vendors/:id
// @access Private
exports.getVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id)
      .populate('user', 'name email phone createdAt');
    if (!vendor) return next(new AppError('Vendor not found', 404));

    // Vendors can only view their own profile
    if (req.user.role === 'vendor') {
      const ownVendor = await Vendor.findOne({ user: req.user._id });
      if (!ownVendor || ownVendor._id.toString() !== req.params.id) {
        return next(new AppError('Not authorized to view this vendor', 403));
      }
    }

    res.status(200).json({ success: true, vendor });
  } catch (err) { next(err); }
};

// @desc  Update own vendor profile
// @route PUT /api/vendors/:id
// @access Vendor (own profile), Admin
exports.updateVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) return next(new AppError('Vendor not found', 404));

    // Vendors can only update their own profile
    if (req.user.role === 'vendor' && vendor.user.toString() !== req.user.id) {
      return next(new AppError('Not authorized', 403));
    }

    // Prevent vendors from changing their status
    if (req.user.role === 'vendor') delete req.body.status;

    const updated = await Vendor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.status(200).json({ success: true, vendor: updated });
  } catch (err) { next(err); }
};

// @desc  Approve vendor (Procurement only)
// @route PUT /api/vendors/:id/approve
// @access Procurement
exports.approveVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id).populate('user', 'name email');
    if (!vendor) return next(new AppError('Vendor not found', 404));
    if (vendor.status !== 'pending') {
      return next(new AppError(`Vendor is already ${vendor.status}`, 400));
    }

    vendor.status = 'approved';
    vendor.approvedBy = req.user._id;
    vendor.approvedAt = new Date();
    await vendor.save();
    await User.findByIdAndUpdate(vendor.user._id, { status: 'active' });

    // Notify the vendor user
    await createNotification(
      vendor.user._id,
      'Registration Approved',
      'Your vendor registration has been approved. You can now view requirements and submit proposals.',
      'success', 'Vendor', vendor._id
    );

    res.status(200).json({ success: true, message: 'Vendor approved successfully', vendor });
  } catch (err) { next(err); }
};

// @desc  Reject vendor (Procurement only)
// @route PUT /api/vendors/:id/reject
// @access Procurement
exports.rejectVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id).populate('user', 'name email');
    if (!vendor) return next(new AppError('Vendor not found', 404));

    vendor.status = 'rejected';
    vendor.rejectionReason = req.body.reason || 'Does not meet requirements';
    await vendor.save();
    await User.findByIdAndUpdate(vendor.user._id, { status: 'inactive' });

    await createNotification(
      vendor.user._id,
      'Registration Rejected',
      `Your vendor registration has been rejected. Reason: ${vendor.rejectionReason}`,
      'danger', 'Vendor', vendor._id
    );

    res.status(200).json({ success: true, message: 'Vendor rejected', vendor });
  } catch (err) { next(err); }
};

// @desc  Deactivate vendor (Admin or Procurement)
// @route PUT /api/vendors/:id/deactivate
// @access Admin, Procurement
exports.deactivateVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findByIdAndUpdate(
      req.params.id,
      { status: 'inactive' },
      { new: true }
    );
    if (!vendor) return next(new AppError('Vendor not found', 404));
    await User.findByIdAndUpdate(vendor.user, { status: 'inactive' });
    res.status(200).json({ success: true, message: 'Vendor deactivated', vendor });
  } catch (err) { next(err); }
};
