/**
 * User Controller (Admin only)
 */
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');

// @desc  Get all users
// @route GET /api/users
// @access Admin
exports.getUsers = async (req, res, next) => {
  try {
    const { role, status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({ success: true, count: users.length, total, users });
  } catch (err) { next(err); }
};

// @desc  Get single user
// @route GET /api/users/:id
// @access Admin
exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));
    res.status(200).json({ success: true, user });
  } catch (err) { next(err); }
};

// @desc  Create user (Admin creates manager/procurement accounts)
// @route POST /api/users
// @access Admin
exports.createUser = async (req, res, next) => {
  try {
    const user = await User.create(req.body);
    res.status(201).json({ success: true, message: 'User created', user });
  } catch (err) { next(err); }
};

// @desc  Update user
// @route PUT /api/users/:id
// @access Admin
exports.updateUser = async (req, res, next) => {
  try {
    const { password, ...updateData } = req.body; // Prevent password update via this route
    const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
    if (!user) return next(new AppError('User not found', 404));
    res.status(200).json({ success: true, user });
  } catch (err) { next(err); }
};

// @desc  Delete user
// @route DELETE /api/users/:id
// @access Admin
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));
    if (user.role === 'admin' && req.user._id.toString() === user._id.toString()) {
      return next(new AppError('Cannot delete your own admin account', 400));
    }
    await user.deleteOne();
    res.status(200).json({ success: true, message: 'User removed' });
  } catch (err) { next(err); }
};
