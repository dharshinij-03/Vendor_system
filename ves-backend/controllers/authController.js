/**
 * Auth Controller
 * POST /api/auth/register
 * POST /api/auth/login
 * GET  /api/auth/me
 * PUT  /api/auth/change-password
 */
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { sendTokenResponse } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

// @desc  Register a new user (self-service: vendor | procurement | manager | admin)
// @route POST /api/auth/register
// @access Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, companyName, category, phone, country } = req.body;

    const allowedSelfRegisterRoles = ['vendor', 'procurement', 'manager', 'admin'];
    const userRole = role || 'vendor';
    if (!allowedSelfRegisterRoles.includes(userRole)) {
      return next(new AppError('Invalid role for registration', 400));
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: userRole,
      status: userRole === 'vendor' ? 'pending' : 'active',
    });

    // If vendor, also create a Vendor profile
    if (userRole === 'vendor') {
      await Vendor.create({
        user: user._id,
        companyName: companyName || name,
        category: category || 'Other',
        phone,
        country: country || 'India',
        status: 'pending', // Needs procurement approval
      });
    }

    sendTokenResponse(user, 201, res);
  } catch (err) {
    next(err);
  }
};

// @desc  Login
// @route POST /api/auth/login
// @access Public
exports.login = async (req, res, next) => {
  try {
    const { email, password, role: selectedRole } = req.body;

    if (!email || !password) {
      return next(new AppError('Please provide email and password', 400));
    }

    // Include password for comparison
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return next(new AppError('Invalid credentials', 401));
    }

    if (selectedRole && selectedRole !== user.role) {
      return next(
        new AppError(
          `This account is registered as ${user.role}. Choose "${user.role}" in the role field and try again.`,
          403
        )
      );
    }

    if (user.status === 'inactive') {
      return next(new AppError('Account deactivated. Contact administrator.', 403));
    }
    if (user.role === 'vendor') {
      const vendorProfile = await Vendor.findOne({ user: user._id });
      if (!vendorProfile || vendorProfile.status !== 'approved') {
        return next(new AppError('Vendor access is pending procurement approval.', 403));
      }
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc  Get current user
// @route GET /api/auth/me
// @access Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    let vendorProfile = null;
    if (user.role === 'vendor') {
      vendorProfile = await Vendor.findOne({ user: user._id });
    }
    res.status(200).json({ success: true, user, vendorProfile });
  } catch (err) {
    next(err);
  }
};

// @desc  Change password
// @route PUT /api/auth/change-password
// @access Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+password');

    if (!(await user.matchPassword(currentPassword))) {
      return next(new AppError('Current password is incorrect', 401));
    }

    user.password = newPassword;
    await user.save();

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};
