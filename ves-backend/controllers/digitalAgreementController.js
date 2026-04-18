/**
 * Digital Agreement Module — extends classic agreements without altering legacy handlers.
 */
const Agreement = require('../models/Agreement');
const Proposal = require('../models/Proposal');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const PDFDocument = require('pdfkit');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../utils/helpers');

const isDigital = (ag) => Boolean(ag?.workflowStatus);

const DIGITAL_STATUSES = [
  'draft',
  'pending_vendor',
  'negotiation',
  'accepted_vendor',
  'pending_manager',
  'finalized',
  'rejected_manager',
];

const pushHistory = (agreement, req, action, notes = '', metadata = {}) => {
  if (!agreement.history) agreement.history = [];
  agreement.history.push({
    at: new Date(),
    user: req.user._id,
    role: req.user.role,
    action,
    notes,
    metadata,
  });
};

const emitUser = (req, userId, event, payload) => {
  const io = req.app.get('io');
  if (io && userId) io.to(`user:${userId.toString()}`).emit(event, payload);
};

const assertNotLocked = (agreement) => {
  if (agreement.isLocked) throw new AppError('Agreement is locked and read-only', 403);
};

const canViewAgreement = async (agreement, user) => {
  if (['admin', 'manager'].includes(user.role)) return true;
  if (user.role === 'procurement') {
    return agreement.createdBy?.toString() === user._id.toString();
  }
  if (user.role === 'vendor') {
    const vendor = await Vendor.findOne({ user: user._id });
    return vendor && agreement.vendor.toString() === vendor._id.toString();
  }
  return false;
};

// @route POST /api/agreements/digital
exports.createDigitalDraft = async (req, res, next) => {
  try {
    const {
      proposal: proposalId,
      finalPrice,
      termsAndConditions,
      paymentTerms,
      deliveryTerms,
      validityDate,
      executionTimeline,
      assignedManager,
    } = req.body;

    const proposal = await Proposal.findById(proposalId)
      .populate({ path: 'vendor', populate: { path: 'user', select: '_id' } })
      .populate('requirement', 'title');

    if (!proposal) return next(new AppError('Proposal not found', 404));
    if (proposal.status !== 'approved') {
      return next(new AppError('Agreement can only be created for approved proposals', 400));
    }

    const existing = await Agreement.findOne({ proposal: proposal._id });
    if (existing) return next(new AppError('Agreement already exists for this proposal', 400));

    const agreement = await Agreement.create({
      proposal: proposal._id,
      requirement: proposal.requirement._id,
      vendor: proposal.vendor._id,
      createdBy: req.user._id,
      finalPrice,
      termsAndConditions,
      paymentTerms,
      deliveryTerms,
      validityDate,
      executionTimeline: executionTimeline || '',
      assignedManager: assignedManager || null,
      status: 'draft',
      workflowStatus: 'draft',
      version: 1,
      vendorAction: 'pending',
      history: [],
    });

    pushHistory(agreement, req, 'digital_draft_created', 'Digital agreement draft created', {
      version: agreement.version,
    });
    await agreement.save();

    res.status(201).json({ success: true, message: 'Digital agreement draft created', agreement });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/vendor
exports.listForVendor = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor) return next(new AppError('Vendor not found', 404));
    const agreements = await Agreement.find({ vendor: vendor._id, workflowStatus: { $in: DIGITAL_STATUSES } })
      .populate('requirement', 'title budget deadline')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
    res.status(200).json({ success: true, count: agreements.length, agreements });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/manager-queue
exports.listManagerQueue = async (req, res, next) => {
  try {
    if (!['manager', 'admin'].includes(req.user.role)) {
      return next(new AppError('Not authorized', 403));
    }
    // Manager should see both:
    // - Items pending their final decision
    // - Finalized agreements for read-only reference
    const agreements = await Agreement.find({
      $or: [
        { workflowStatus: 'accepted_vendor', status: 'pending_manager' },
        { workflowStatus: 'finalized' },
      ],
    })
      .populate('requirement', 'title')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
    res.status(200).json({ success: true, count: agreements.length, agreements });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/procurement
exports.listForProcurement = async (req, res, next) => {
  try {
    const agreements = await Agreement.find({
      createdBy: req.user._id,
      workflowStatus: { $in: DIGITAL_STATUSES },
    })
      .populate('requirement', 'title')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .sort({ updatedAt: -1 });
    res.status(200).json({ success: true, count: agreements.length, agreements });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/:id
exports.getAgreementById = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id)
      .populate('requirement', 'title description budget deadline')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email companyName' } })
      .populate('createdBy', 'name email role')
      .populate('assignedManager', 'name email')
      .populate('finalizedBy', 'name email')
      .populate({ path: 'history.user', select: 'name email role' });

    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!(await canViewAgreement(agreement, req.user))) {
      return next(new AppError('Not authorized to view this agreement', 403));
    }

    res.status(200).json({ success: true, agreement });
  } catch (err) {
    next(err);
  }
};

// @route PUT /api/agreements/:id  (digital only — procurement)
exports.updateDigitalAgreement = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id);
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) return next(new AppError('Use classic agreement flow for this record', 400));
    assertNotLocked(agreement);
    if (req.user.role !== 'procurement' || agreement.createdBy.toString() !== req.user._id.toString()) {
      return next(new AppError('Only owning procurement can edit', 403));
    }
    if (!['draft', 'negotiation'].includes(agreement.workflowStatus)) {
      return next(new AppError('Agreement cannot be edited in the current state', 400));
    }

    const prev = {
      finalPrice: agreement.finalPrice,
      termsAndConditions: agreement.termsAndConditions,
      paymentTerms: agreement.paymentTerms,
      deliveryTerms: agreement.deliveryTerms,
      executionTimeline: agreement.executionTimeline,
      validityDate: agreement.validityDate,
    };

    const { finalPrice, termsAndConditions, paymentTerms, deliveryTerms, executionTimeline, validityDate, assignedManager } = req.body;
    if (finalPrice !== undefined) agreement.finalPrice = finalPrice;
    if (termsAndConditions !== undefined) agreement.termsAndConditions = termsAndConditions;
    if (paymentTerms !== undefined) agreement.paymentTerms = paymentTerms;
    if (deliveryTerms !== undefined) agreement.deliveryTerms = deliveryTerms;
    if (executionTimeline !== undefined) agreement.executionTimeline = executionTimeline;
    if (validityDate !== undefined) agreement.validityDate = validityDate;
    if (assignedManager !== undefined) agreement.assignedManager = assignedManager || null;

    if (agreement.workflowStatus === 'negotiation') {
      agreement.version = (agreement.version || 1) + 1;
    }

    pushHistory(agreement, req, 'terms_updated', req.body.changeSummary || 'Terms updated', { prev, version: agreement.version });
    await agreement.save();

    res.status(200).json({ success: true, agreement });
  } catch (err) {
    next(err);
  }
};

// @route PATCH /api/agreements/:id/send
exports.sendToVendor = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id).populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) return next(new AppError('Not a digital agreement', 400));
    assertNotLocked(agreement);
    if (req.user.role !== 'procurement' || agreement.createdBy.toString() !== req.user._id.toString()) {
      return next(new AppError('Not authorized', 403));
    }
    if (!['draft', 'negotiation'].includes(agreement.workflowStatus)) {
      return next(new AppError('Agreement must be in draft or negotiation to send', 400));
    }

    agreement.workflowStatus = 'pending_vendor';
    agreement.status = 'sent';
    agreement.vendorAction = 'pending';
    pushHistory(agreement, req, 'sent_to_vendor', 'Agreement sent to vendor for review', {});
    await agreement.save();

    await createNotification(
      agreement.vendor.user._id,
      'Agreement pending your action',
      'Please review the digital agreement and accept or request changes.',
      'info',
      'Agreement',
      agreement._id
    );
    emitUser(req, agreement.vendor.user._id, 'ves:agreement', { type: 'pending_vendor', agreementId: agreement._id });

    res.status(200).json({ success: true, message: 'Agreement sent to vendor', agreement });
  } catch (err) {
    next(err);
  }
};

// @route PATCH /api/agreements/:id/accept — digital path when workflow pending_vendor
exports.vendorAcceptDigital = async (req, res, next) => {
  try {
    const { acknowledged } = req.body;
    const agreement = await Agreement.findById(req.params.id).populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) {
      return next(new AppError('Use classic accept for non-digital agreements', 400));
    }
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor || agreement.vendor.toString() !== vendor._id.toString()) {
      return next(new AppError('Not authorized', 403));
    }
    if (agreement.workflowStatus !== 'pending_vendor') {
      return next(new AppError('Agreement is not awaiting vendor action', 400));
    }
    if (!acknowledged) {
      return next(new AppError('You must acknowledge the agreement (digital acceptance)', 400));
    }

    agreement.workflowStatus = 'accepted_vendor';
    agreement.status = 'pending_manager';
    agreement.vendorAction = 'accepted';
    agreement.digitalAcknowledgement = {
      confirmed: true,
      acceptedAt: new Date(),
      user: req.user._id,
    };
    agreement.vendorSignedAt = new Date();
    pushHistory(agreement, req, 'vendor_accepted', 'Vendor accepted — pending manager approval', {});
    await agreement.save();

    const managers = await User.find({ role: 'manager', status: 'active' });
    for (const mgr of managers) {
      await createNotification(
        mgr._id,
        'Agreement awaiting manager approval',
        'A vendor has accepted a digital agreement. Please review and approve.',
        'warning',
        'Agreement',
        agreement._id
      );
      emitUser(req, mgr._id, 'ves:agreement', { type: 'pending_manager', agreementId: agreement._id });
    }

    res.status(200).json({ success: true, message: 'Agreement accepted — sent to manager', agreement });
  } catch (err) {
    next(err);
  }
};

// @route PATCH /api/agreements/:id/negotiate — digital vendor negotiate
exports.vendorNegotiateDigital = async (req, res, next) => {
  try {
    const { negotiationNote } = req.body;
    const agreement = await Agreement.findById(req.params.id).populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) {
      return next(new AppError('Use classic negotiate for non-digital agreements', 400));
    }
    const vendor = await Vendor.findOne({ user: req.user._id });
    if (!vendor || agreement.vendor.toString() !== vendor._id.toString()) {
      return next(new AppError('Not authorized', 403));
    }
    if (agreement.workflowStatus !== 'pending_vendor') {
      return next(new AppError('Negotiation is only allowed while pending vendor review', 400));
    }

    agreement.workflowStatus = 'negotiation';
    agreement.status = 'negotiating';
    agreement.vendorAction = 'negotiation_requested';
    agreement.negotiationNote = negotiationNote || '';
    pushHistory(agreement, req, 'vendor_negotiation', negotiationNote || 'Vendor requested changes', {});
    await agreement.save();

    await createNotification(
      agreement.createdBy,
      'Negotiation requested',
      `Vendor requested changes to agreement: ${negotiationNote || '(no details)'}`,
      'warning',
      'Agreement',
      agreement._id
    );
    emitUser(req, agreement.createdBy, 'ves:agreement', { type: 'negotiation', agreementId: agreement._id });

    res.status(200).json({ success: true, message: 'Negotiation request submitted', agreement });
  } catch (err) {
    next(err);
  }
};

// @route PATCH /api/agreements/:id/approve — manager finalizes digital agreement
exports.managerApproveDigital = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id).populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) return next(new AppError('Use classic finalize for non-digital agreements', 400));
    if (req.user.role !== 'manager') return next(new AppError('Manager only', 403));
    if (agreement.workflowStatus !== 'accepted_vendor' && agreement.workflowStatus !== 'pending_manager') {
      return next(new AppError('Agreement is not awaiting manager approval', 400));
    }

    agreement.workflowStatus = 'finalized';
    agreement.status = 'finalized';
    agreement.isLocked = true;
    agreement.finalizedBy = req.user._id;
    agreement.finalizedAt = new Date();
    pushHistory(agreement, req, 'manager_approved', 'Manager approved — agreement finalized', {});
    await agreement.save();

    await createNotification(agreement.createdBy, 'Agreement finalized', 'Manager approved the digital agreement. It is now locked.', 'success', 'Agreement', agreement._id);
    await createNotification(
      agreement.vendor.user._id,
      'Agreement finalized',
      'Your agreement has been approved by the manager and is now active.',
      'success',
      'Agreement',
      agreement._id
    );
    emitUser(req, agreement.createdBy, 'ves:agreement', { type: 'finalized', agreementId: agreement._id });
    emitUser(req, agreement.vendor.user._id, 'ves:agreement', { type: 'finalized', agreementId: agreement._id });

    res.status(200).json({ success: true, message: 'Agreement finalized', agreement });
  } catch (err) {
    next(err);
  }
};

// @route PATCH /api/agreements/:id/reject-manager
exports.managerRejectDigital = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const agreement = await Agreement.findById(req.params.id).populate({ path: 'vendor', populate: { path: 'user', select: '_id' } });
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!isDigital(agreement)) return next(new AppError('Not a digital agreement', 400));
    if (req.user.role !== 'manager') return next(new AppError('Manager only', 403));
    if (!['accepted_vendor', 'pending_manager'].includes(agreement.workflowStatus)) {
      return next(new AppError('Agreement is not awaiting manager decision', 400));
    }

    agreement.workflowStatus = 'negotiation';
    agreement.status = 'negotiating';
    pushHistory(agreement, req, 'manager_rejected', reason || 'Manager rejected — return to procurement', {});
    await agreement.save();

    await createNotification(
      agreement.createdBy,
      'Agreement returned by manager',
      reason || 'Manager rejected the agreement. Please revise and resend.',
      'danger',
      'Agreement',
      agreement._id
    );
    emitUser(req, agreement.createdBy, 'ves:agreement', { type: 'manager_rejected', agreementId: agreement._id });

    res.status(200).json({ success: true, message: 'Returned to procurement for revision', agreement });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/:id/export-text
exports.exportText = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id)
      .populate('requirement')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('createdBy', 'name email')
      .populate('finalizedBy', 'name email')
      .populate('assignedManager', 'name email')
      .populate('digitalAcknowledgement.user', 'name email');
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!(await canViewAgreement(agreement, req.user))) return next(new AppError('Not authorized', 403));

    const text = [
      `VES DIGITAL AGREEMENT EXPORT`,
      `ID: ${agreement._id}`,
      `Version: ${agreement.version || 1}`,
      `Status: ${agreement.status} / Workflow: ${agreement.workflowStatus || 'classic'}`,
      ``,
      `PARTIES`,
      `Vendor: ${(agreement.vendor && agreement.vendor.companyName) || agreement.vendor?.user?.name || 'N/A'}`,
      `Requirement: ${agreement.requirement?.title || 'N/A'}`,
      ``,
      `COMMERCIAL`,
      `Price: INR ${agreement.finalPrice}`,
      `Validity: ${agreement.validityDate}`,
      `Execution timeline: ${agreement.executionTimeline || agreement.deliveryTerms}`,
      ``,
      `PAYMENT TERMS`,
      `${agreement.paymentTerms}`,
      ``,
      `TERMS & CONDITIONS`,
      `${agreement.termsAndConditions}`,
      ``,
      `DELIVERY TERMS`,
      `${agreement.deliveryTerms}`,
      ``,
      `DIGITAL SIGNATURES & APPROVALS`,
      `Vendor accepted: ${agreement.digitalAcknowledgement?.confirmed ? 'Yes' : 'No'}`,
      `Vendor accepted by: ${agreement.digitalAcknowledgement?.user?.name || agreement.vendor?.user?.name || 'N/A'}`,
      `Vendor accepted at: ${agreement.digitalAcknowledgement?.acceptedAt || agreement.vendorSignedAt || 'N/A'}`,
      `Manager approved by: ${agreement.finalizedBy?.name || 'N/A'}`,
      `Manager approved at: ${agreement.finalizedAt || 'N/A'}`,
    ].join('\n');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="agreement-${agreement._id}.txt"`);
    res.status(200).send(text);
  } catch (err) {
    next(err);
  }
};

// @route GET /api/agreements/:id/export-pdf
exports.exportPdf = async (req, res, next) => {
  try {
    const agreement = await Agreement.findById(req.params.id)
      .populate('requirement')
      .populate({ path: 'vendor', populate: { path: 'user', select: 'name email' } })
      .populate('createdBy', 'name email')
      .populate('assignedManager', 'name email');
    if (!agreement) return next(new AppError('Agreement not found', 404));
    if (!(await canViewAgreement(agreement, req.user))) return next(new AppError('Not authorized', 403));

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="agreement-${agreement._id}.pdf"`);

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    doc.fontSize(18).text('VES Digital Agreement', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#666').text(`Agreement ID: ${agreement._id}`, { align: 'center' });
    doc.text(`Version: ${agreement.version || 1} | Workflow: ${agreement.workflowStatus || 'classic'}`, { align: 'center' });
    doc.moveDown();
    doc.fillColor('#111');

    doc.fontSize(13).text('Parties');
    doc.fontSize(11).text(`Vendor: ${(agreement.vendor && agreement.vendor.companyName) || agreement.vendor?.user?.name || 'N/A'}`);
    doc.text(`Procurement: ${agreement.createdBy?.name || 'N/A'}`);
    doc.text(`Manager: ${agreement.assignedManager?.name || 'N/A'}`);
    doc.moveDown();

    doc.fontSize(13).text('Scope');
    doc.fontSize(11).text(`Requirement: ${agreement.requirement?.title || 'N/A'}`);
    doc.text(`Description: ${agreement.requirement?.description || 'N/A'}`);
    doc.moveDown();

    doc.fontSize(13).text('Terms');
    doc.fontSize(11).text(`Final price: INR ${Number(agreement.finalPrice || 0).toLocaleString()}`);
    doc.text(`Validity: ${agreement.validityDate ? new Date(agreement.validityDate).toISOString().slice(0, 10) : 'N/A'}`);
    doc.text(`Execution timeline: ${agreement.executionTimeline || agreement.deliveryTerms || 'N/A'}`);
    doc.moveDown();

    doc.fontSize(13).text('Payment');
    doc.fontSize(11).text(agreement.paymentTerms || 'N/A', { align: 'left' });
    doc.moveDown();

    doc.fontSize(13).text('Conditions');
    doc.fontSize(11).text(agreement.termsAndConditions || 'N/A', { align: 'left' });
    doc.moveDown();

    doc.fontSize(13).text('Digital Signatures & Approvals');
    doc.fontSize(11).text(`Vendor accepted: ${agreement.digitalAcknowledgement?.confirmed ? 'Yes' : 'No'}`);
    doc.text(
      `Vendor accepted by: ${agreement.digitalAcknowledgement?.user?.name || agreement.vendor?.user?.name || 'N/A'}`
    );
    doc.text(
      `Vendor accepted at: ${
        agreement.digitalAcknowledgement?.acceptedAt
          ? new Date(agreement.digitalAcknowledgement.acceptedAt).toLocaleString()
          : agreement.vendorSignedAt
            ? new Date(agreement.vendorSignedAt).toLocaleString()
            : 'N/A'
      }`
    );
    doc.text(`Manager approved by: ${agreement.finalizedBy?.name || 'N/A'}`);
    doc.text(
      `Manager approved at: ${
        agreement.finalizedAt ? new Date(agreement.finalizedAt).toLocaleString() : 'N/A'
      }`
    );
    doc.moveDown();

    doc.fontSize(10).fillColor('#666').text(`Generated at: ${new Date().toLocaleString()}`);
    doc.end();
  } catch (err) {
    next(err);
  }
};
