const express = require('express');
const router = express.Router();
const classic = require('../controllers/agreementController');
const digital = require('../controllers/digitalAgreementController');
const { protect, authorize } = require('../middleware/auth');

const vendorAccept = (req, res, next) => {
  req.body = { ...(req.body || {}), action: 'accept' };
  return classic.vendorAction(req, res, next);
};
const vendorNegotiate = (req, res, next) => {
  req.body = { ...(req.body || {}), action: 'negotiate' };
  return classic.vendorAction(req, res, next);
};

/* ─── Digital agreement module (static paths first) ─── */
router.post('/digital', protect, authorize('procurement'), digital.createDigitalDraft);
router.get('/vendor', protect, authorize('vendor'), digital.listForVendor);
router.get('/procurement', protect, authorize('procurement'), digital.listForProcurement);
router.get('/manager-queue', protect, authorize('manager', 'admin'), digital.listManagerQueue);

/* ─── Classic (unchanged handlers) ─── */
router.get('/', protect, classic.getAgreements);
router.post('/', protect, authorize('procurement'), classic.createAgreement);

router.get('/:id/export-text', protect, digital.exportText);
router.get('/:id/export-pdf', protect, digital.exportPdf);

router.patch('/:id/workflow/send', protect, authorize('procurement'), digital.sendToVendor);
router.patch('/:id/workflow/vendor-accept', protect, authorize('vendor'), digital.vendorAcceptDigital);
router.patch('/:id/workflow/vendor-negotiate', protect, authorize('vendor'), digital.vendorNegotiateDigital);
router.patch('/:id/workflow/manager-approve', protect, authorize('manager'), digital.managerApproveDigital);
router.patch('/:id/workflow/manager-reject', protect, authorize('manager'), digital.managerRejectDigital);

router.put('/:id/finalize', protect, authorize('manager'), classic.finalizeAgreement);
router.put('/:id/vendor-action', protect, authorize('vendor'), classic.vendorAction);
router.patch('/:id/accept', protect, authorize('vendor'), vendorAccept);
router.patch('/:id/negotiate', protect, authorize('vendor'), vendorNegotiate);

/* Digital procurement update (non-classic agreements only — handler validates) */
router.put('/:id', protect, authorize('procurement'), digital.updateDigitalAgreement);

router.get('/:id', protect, digital.getAgreementById);

module.exports = router;
