/**
 * Notification Controller
 */
const Notification = require('../models/Notification');
const { AppError } = require('../middleware/errorHandler');

// @desc  Get notifications for logged-in user
// @route GET /api/notifications
// @access Private
exports.getNotifications = async (req, res, next) => {
  try {
    const { read, limit = 20 } = req.query;
    const filter = { recipient: req.user._id };
    if (read !== undefined) filter.read = read === 'true';

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });

    res.status(200).json({ success: true, count: notifications.length, unreadCount, notifications });
  } catch (err) { next(err); }
};

// @desc  Mark notification as read
// @route PUT /api/notifications/:id/read
// @access Private
exports.markRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { read: true, readAt: new Date() },
      { new: true }
    );
    if (!notification) return next(new AppError('Notification not found', 404));
    res.status(200).json({ success: true, notification });
  } catch (err) { next(err); }
};

// @desc  Mark all as read
// @route PUT /api/notifications/mark-all-read
// @access Private
exports.markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, read: false },
      { read: true, readAt: new Date() }
    );
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (err) { next(err); }
};

// @desc  Delete a notification
// @route DELETE /api/notifications/:id
// @access Private
exports.deleteNotification = async (req, res, next) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, recipient: req.user._id });
    res.status(200).json({ success: true, message: 'Notification deleted' });
  } catch (err) { next(err); }
};
