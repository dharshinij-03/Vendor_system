/**
 * Post-agreement workspace: meetings, work submissions, delivery milestones.
 */
const mongoose = require('mongoose');
const Workspace = require('../models/Workspace');
const { AppError } = require('../middleware/errorHandler');
const { canAccessWorkspace } = require('./workspaceController');
const { createNotification } = require('../utils/helpers');
const Activity = require('../models/Activity');

const logWorkspace = async (workspaceId, actorId, actionType, details) => {
  await Activity.create({
    workspace: workspaceId,
    actor: actorId,
    actionType,
    details,
  });
};

const loadWorkspace = async (id) => Workspace.findById(id);

exports.createMeeting = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));

    const { title, startsAt, endsAt, agenda, meetLink } = req.body;
    if (!title || !startsAt || !endsAt) return next(new AppError('title, startsAt, endsAt are required', 400));

    const meeting = {
      _id: new mongoose.Types.ObjectId(),
      title,
      startsAt,
      endsAt,
      agenda: agenda || '',
      meetLink: meetLink || '',
      createdBy: req.user._id,
      status: 'scheduled',
    };
    ws.meetings = ws.meetings || [];
    ws.meetings.push(meeting);
    await ws.save();

    await logWorkspace(ws._id, req.user._id, 'meeting', `Meeting scheduled: ${title}`);

    const io = req.app.get('io');
    if (io) {
      io.to(`workspace:${ws._id}`).emit('meeting_scheduled', { workspaceId: ws._id, meeting });
    }

    res.status(201).json({ success: true, meeting });
  } catch (err) {
    next(err);
  }
};

exports.listMeetings = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    res.status(200).json({ success: true, meetings: ws.meetings || [] });
  } catch (err) {
    next(err);
  }
};

exports.updateMeeting = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));

    const m = (ws.meetings || []).id(req.params.meetingId);
    if (!m) return next(new AppError('Meeting not found', 404));
    Object.assign(m, req.body);
    await ws.save();
    res.status(200).json({ success: true, meeting: m });
  } catch (err) {
    next(err);
  }
};

exports.deleteMeeting = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    if (!['procurement', 'admin'].includes(req.user.role)) {
      return next(new AppError('Only procurement or admin can remove meetings', 403));
    }
    ws.meetings = (ws.meetings || []).filter((x) => x._id.toString() !== req.params.meetingId);
    await ws.save();
    res.status(200).json({ success: true, message: 'Meeting removed' });
  } catch (err) {
    next(err);
  }
};

exports.createSubmission = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    if (!['vendor', 'procurement'].includes(req.user.role)) {
      return next(new AppError('Only vendor or procurement can submit work packages', 403));
    }

    const { title, description, fileUrl } = req.body;
    if (!title) return next(new AppError('Title is required', 400));

    const submission = {
      _id: new mongoose.Types.ObjectId(),
      title,
      description: description || '',
      fileUrl: fileUrl || '',
      submittedBy: req.user._id,
      status: 'submitted',
      submittedAt: new Date(),
    };
    ws.submissions = ws.submissions || [];
    ws.submissions.push(submission);
    await ws.save();

    await logWorkspace(ws._id, req.user._id, 'submission', `Work submitted: ${title}`);

    const io = req.app.get('io');
    if (io) io.to(`workspace:${ws._id}`).emit('submission_created', { workspaceId: ws._id, submission });

    res.status(201).json({ success: true, submission });
  } catch (err) {
    next(err);
  }
};

exports.listSubmissions = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    res.status(200).json({ success: true, submissions: ws.submissions || [] });
  } catch (err) {
    next(err);
  }
};

exports.updateSubmission = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    if (!['procurement', 'admin'].includes(req.user.role)) {
      return next(new AppError('Only procurement can review submissions', 403));
    }

    const s = (ws.submissions || []).id(req.params.submissionId);
    if (!s) return next(new AppError('Submission not found', 404));
    const { status, reviewNote } = req.body;
    if (status) s.status = status;
    if (reviewNote !== undefined) s.reviewNote = reviewNote;
    s.reviewedAt = new Date();
    await ws.save();

    await createNotification(
      s.submittedBy,
      'Submission reviewed',
      `Your submission "${s.title}" was updated to: ${s.status}`,
      'info',
      'Workspace',
      ws._id
    );

    res.status(200).json({ success: true, submission: s });
  } catch (err) {
    next(err);
  }
};

exports.addMilestone = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    if (!['procurement', 'vendor', 'admin'].includes(req.user.role)) {
      return next(new AppError('Not authorized', 403));
    }
    const { label, dueDate } = req.body;
    if (!label) return next(new AppError('label required', 400));
    ws.deliveryMilestones = ws.deliveryMilestones || [];
    ws.deliveryMilestones.push({
      _id: new mongoose.Types.ObjectId(),
      label,
      dueDate: dueDate || null,
      completed: false,
    });
    await ws.save();
    await logWorkspace(ws._id, req.user._id, 'delivery', `Milestone added: ${label}`);
    res.status(201).json({ success: true, milestones: ws.deliveryMilestones });
  } catch (err) {
    next(err);
  }
};

exports.updateMilestone = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));

    const ms = (ws.deliveryMilestones || []).id(req.params.milestoneId);
    if (!ms) return next(new AppError('Milestone not found', 404));
    if (req.body.completed === true) {
      ms.completed = true;
      ms.completedAt = new Date();
    } else if (req.body.completed === false) {
      ms.completed = false;
      ms.completedAt = null;
    }
    if (req.body.label) ms.label = req.body.label;
    if (req.body.dueDate !== undefined) ms.dueDate = req.body.dueDate;
    await ws.save();
    await logWorkspace(ws._id, req.user._id, 'delivery', `Milestone updated: ${ms.label}`);
    res.status(200).json({ success: true, milestone: ms });
  } catch (err) {
    next(err);
  }
};

exports.listMilestones = async (req, res, next) => {
  try {
    const ws = await loadWorkspace(req.params.workspaceId);
    if (!ws) return next(new AppError('Workspace not found', 404));
    if (!(await canAccessWorkspace(ws, req.user))) return next(new AppError('Not authorized', 403));
    res.status(200).json({ success: true, milestones: ws.deliveryMilestones || [] });
  } catch (err) {
    next(err);
  }
};
