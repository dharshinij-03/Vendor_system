/**
 * Utility Helpers
 */
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');

// Generate JWT
exports.generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// Send token response
exports.sendTokenResponse = (user, statusCode, res) => {
  const token = exports.generateToken(user._id);
  res.status(statusCode).json({
    success: true,
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    },
  });
};

// Create notification helper
exports.createNotification = async (recipientId, title, message, type = 'info', relatedModel = null, relatedId = null) => {
  try {
    await Notification.create({
      recipient: recipientId,
      title,
      message,
      type,
      relatedModel,
      relatedId,
    });
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};

// Paginate helper
exports.paginate = (query, page = 1, limit = 10) => {
  const skip = (page - 1) * limit;
  return query.skip(skip).limit(limit);
};
