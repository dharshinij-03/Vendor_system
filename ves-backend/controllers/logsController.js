/**
 * System / workspace activity logs (Admin monitoring)
 */
const Activity = require('../models/Activity');
const { AppError } = require('../middleware/errorHandler');

exports.getLogs = async (req, res, next) => {
  try {
    const { limit = 200, workspaceId } = req.query;
    const filter = {};
    if (workspaceId) filter.workspace = workspaceId;

    const logs = await Activity.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 200, 500))
      .populate('actor', 'name email role')
      .populate('workspace');

    res.status(200).json({ success: true, count: logs.length, logs });
  } catch (err) {
    next(err);
  }
};
