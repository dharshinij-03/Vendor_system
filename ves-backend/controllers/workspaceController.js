const fs = require('fs');
const path = require('path');
const Proposal = require('../models/Proposal');
const Vendor = require('../models/Vendor');
const Workspace = require('../models/Workspace');
const Message = require('../models/Message');
const WorkspaceFile = require('../models/WorkspaceFile');
const Activity = require('../models/Activity');
const { createNotification } = require('../utils/helpers');

const canAccessWorkspace = async (workspace, user) => {
  if (!workspace || !user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'manager') return true;
  if (user.role === 'procurement') return workspace.procurementUser?.toString() === user._id.toString();
  if (user.role === 'vendor') {
    const vendor = await Vendor.findOne({ user: user._id });
    return !!vendor && workspace.vendor?.toString() === vendor._id.toString();
  }
  return false;
};

const logActivity = async (workspaceId, actorId, actionType, details) => {
  await Activity.create({
    workspace: workspaceId,
    actor: actorId,
    actionType,
    details,
  });
};

exports.createWorkspace = async (req, res, next) => {
  try {
    const { proposalId, procurementUserId, managerUserId } = req.body;
    const proposal = await Proposal.findById(proposalId).populate('requirement');
    if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found' });
    if (proposal.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Workspace can be created only for approved proposals' });
    }

    const existing = await Workspace.findOne({ proposal: proposal._id });
    if (existing) return res.status(200).json({ success: true, workspace: existing, message: 'Workspace already exists' });

    const workspace = await Workspace.create({
      proposal: proposal._id,
      requirement: proposal.requirement._id,
      vendor: proposal.vendor,
      procurementUser: procurementUserId || req.user._id,
      managerUser: managerUserId || null,
      createdBy: req.user._id,
    });

    await logActivity(workspace._id, req.user._id, 'workspace_create', 'Workspace created after proposal approval');

    res.status(201).json({ success: true, workspace });
  } catch (err) {
    next(err);
  }
};

exports.getWorkspace = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.id)
      .populate('proposal', 'status proposedPrice timeline')
      .populate('requirement', 'title deadline budget')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('procurementUser', 'name email')
      .populate('managerUser', 'name email');

    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized to access this workspace' });

    res.status(200).json({ success: true, workspace });
  } catch (err) {
    next(err);
  }
};

exports.listMyWorkspaces = async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === 'procurement') {
      filter = { procurementUser: req.user._id };
    } else if (req.user.role === 'vendor') {
      const vendor = await Vendor.findOne({ user: req.user._id });
      if (!vendor) return res.status(404).json({ success: false, message: 'Vendor profile not found' });
      filter = { vendor: vendor._id };
    } else if (!['manager', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const workspaces = await Workspace.find(filter)
      .populate('requirement', 'title status')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .sort({ updatedAt: -1 })
      .limit(200);

    res.status(200).json({ success: true, count: workspaces.length, workspaces });
  } catch (err) {
    next(err);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { workspaceId, text } = req.body;
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });

    const message = await Message.create({
      workspace: workspace._id,
      sender: req.user._id,
      text,
    });

    await logActivity(workspace._id, req.user._id, 'message', `Message sent: ${text.slice(0, 120)}`);
    const io = req.app.get('io');
    if (io) {
      io.to(`workspace:${workspace._id}`).emit('receive_message', {
        workspaceId: workspace._id,
        message: {
          _id: message._id,
          text: message.text,
          sender: { _id: req.user._id, name: req.user.name, role: req.user.role },
          status: message.status,
          createdAt: message.createdAt,
        },
      });
    }

    await createNotification(
      workspace.procurementUser,
      'New workspace message',
      'A new message was posted in workspace chat.',
      'info',
      'Workspace',
      workspace._id
    );

    res.status(201).json({ success: true, message });
  } catch (err) {
    next(err);
  }
};

exports.getMessages = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });

    const messages = await Message.find({ workspace: workspace._id })
      .populate('sender', 'name role')
      .sort({ createdAt: 1 });

    await Message.updateMany(
      { workspace: workspace._id, sender: { $ne: req.user._id }, status: 'sent' },
      { $set: { status: 'read', readAt: new Date() } }
    );

    res.status(200).json({ success: true, messages });
  } catch (err) {
    next(err);
  }
};

exports.uploadFile = async (req, res, next) => {
  try {
    const { workspaceId, category = 'documents' } = req.body;
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const relativePath = path.relative(process.cwd(), req.file.path).replace(/\\/g, '/');
    const fileRecord = await WorkspaceFile.create({
      workspace: workspace._id,
      proposal: workspace.proposal,
      requirement: workspace.requirement,
      vendor: workspace.vendor,
      uploadedBy: req.user._id,
      originalName: req.file.originalname,
      storagePath: relativePath,
      category,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });

    await logActivity(workspace._id, req.user._id, 'file_upload', `File uploaded: ${req.file.originalname}`);

    const io = req.app.get('io');
    if (io) {
      io.to(`workspace:${workspace._id}`).emit('file_uploaded', {
        workspaceId: workspace._id,
        file: fileRecord,
      });
    }

    res.status(201).json({ success: true, file: fileRecord });
  } catch (err) {
    next(err);
  }
};

exports.getFiles = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });

    const files = await WorkspaceFile.find({ workspace: workspace._id, isDeleted: false })
      .populate('uploadedBy', 'name role')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, files });
  } catch (err) {
    next(err);
  }
};

exports.deleteFile = async (req, res, next) => {
  try {
    const file = await WorkspaceFile.findById(req.params.fileId).populate('workspace');
    if (!file || file.isDeleted) return res.status(404).json({ success: false, message: 'File not found' });
    const allowed = await canAccessWorkspace(file.workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });
    if (!['admin', 'procurement'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Only admin/procurement can delete files' });
    }

    file.isDeleted = true;
    await file.save();
    const absPath = path.join(process.cwd(), file.storagePath);
    if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
    await logActivity(file.workspace._id, req.user._id, 'file_delete', `File deleted: ${file.originalName}`);
    res.status(200).json({ success: true, message: 'File deleted' });
  } catch (err) {
    next(err);
  }
};

exports.updateProgress = async (req, res, next) => {
  try {
    const { workspaceId, status, progressNote } = req.body;
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });
    if (!['vendor', 'procurement'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Only vendor/procurement can update progress' });
    }

    workspace.status = status;
    workspace.progressNote = progressNote || '';
    await workspace.save();

    await logActivity(workspace._id, req.user._id, 'status_update', `Progress updated to: ${status}`);

    const io = req.app.get('io');
    if (io) {
      io.to(`workspace:${workspace._id}`).emit('status_updated', {
        workspaceId: workspace._id,
        status: workspace.status,
        progressNote: workspace.progressNote,
      });
    }

    res.status(200).json({ success: true, workspace });
  } catch (err) {
    next(err);
  }
};

exports.getActivities = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) return res.status(404).json({ success: false, message: 'Workspace not found' });
    const allowed = await canAccessWorkspace(workspace, req.user);
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized' });

    const activities = await Activity.find({ workspace: workspace._id })
      .populate('actor', 'name role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({ success: true, activities });
  } catch (err) {
    next(err);
  }
};

exports.canAccessWorkspace = canAccessWorkspace;
