/**
 * Evaluation Controller — KPI-based Vendor Scoring
 */
const Evaluation = require('../models/Evaluation');
const Vendor = require('../models/Vendor');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');

// @desc  Get all evaluations
// @route GET /api/evaluations
// @access Admin, Manager, Procurement, Vendor (own)
exports.getEvaluations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'vendor') {
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return next(new AppError('Vendor not found', 404));
      filter.vendor = vendor._id;
    }

    const evaluations = await Evaluation.find(filter)
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('evaluatedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: evaluations.length, evaluations });
  } catch (err) { next(err); }
};

// @desc  Get vendor rankings
// @route GET /api/evaluations/rankings
// @access Private
exports.getRankings = async (req, res, next) => {
  try {
    // Aggregate latest evaluation per vendor + average across all evals
    const rankings = await Evaluation.aggregate([
      {
        $group: {
          _id: '$vendor',
          avgScore: { $avg: '$averageScore' },
          avgQuality: { $avg: '$qualityScore' },
          avgDelivery: { $avg: '$deliveryScore' },
          avgCost: { $avg: '$costScore' },
          avgService: { $avg: '$serviceScore' },
          totalEvaluations: { $sum: 1 },
          lastEvaluated: { $max: '$createdAt' },
        },
      },
      { $sort: { avgScore: -1 } },
    ]);

    // Populate vendor info
    const Vendor = require('../models/Vendor');
    const enriched = await Promise.all(
      rankings.map(async (r, i) => {
        const vendor = await Vendor.findById(r._id).populate('user', 'name email');
        return {
          rank: i + 1,
          vendor,
          scores: {
            overall: parseFloat(r.avgScore.toFixed(2)),
            quality: parseFloat(r.avgQuality.toFixed(2)),
            delivery: parseFloat(r.avgDelivery.toFixed(2)),
            cost: parseFloat(r.avgCost.toFixed(2)),
            service: parseFloat(r.avgService.toFixed(2)),
          },
          totalEvaluations: r.totalEvaluations,
          lastEvaluated: r.lastEvaluated,
        };
      })
    );

    res.status(200).json({ success: true, rankings: enriched });
  } catch (err) { next(err); }
};

// @desc  Submit KPI evaluation (Procurement)
// @route POST /api/evaluations
// @access Procurement
exports.submitEvaluation = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.body.vendor).populate('user', '_id name');
    if (!vendor) return next(new AppError('Vendor not found', 404));
    if (vendor.status !== 'approved') {
      return next(new AppError('Can only evaluate approved vendors', 400));
    }

    const evaluation = await Evaluation.create({
      ...req.body,
      evaluatedBy: req.user._id,
    });

    // Update vendor's kpiScore with latest average across all evaluations
    const allEvals = await Evaluation.find({ vendor: vendor._id });
    const avgScore = allEvals.reduce((s, e) => s + e.averageScore, 0) / allEvals.length;
    await Vendor.findByIdAndUpdate(vendor._id, { kpiScore: parseFloat(avgScore.toFixed(2)) });

    // Notify vendor
    await createNotification(
      vendor.user._id,
      'KPI Evaluation Completed',
      `Your performance evaluation is complete. Overall score: ${evaluation.averageScore}/100`,
      'info', 'Evaluation', evaluation._id
    );

    res.status(201).json({ success: true, message: 'Evaluation submitted', evaluation });
  } catch (err) { next(err); }
};

// @desc  Get single evaluation
// @route GET /api/evaluations/:id
// @access Private
exports.getEvaluation = async (req, res, next) => {
  try {
    const evaluation = await Evaluation.findById(req.params.id)
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('evaluatedBy', 'name');
    if (!evaluation) return next(new AppError('Evaluation not found', 404));
    res.status(200).json({ success: true, evaluation });
  } catch (err) { next(err); }
};
