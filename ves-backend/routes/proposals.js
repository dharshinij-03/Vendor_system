const express = require('express');
const router = express.Router();
const {
  getProposals,
  submitProposal,
  shortlistProposal,
  approveProposal,
  rejectProposal,
  getShortlistedProposals,
  getMyProposals,
  getProposalsByRequirement,
} = require('../controllers/proposalController');
const { protect, authorize } = require('../middleware/auth');

router.get('/shortlisted', protect, authorize('manager', 'procurement', 'admin'), getShortlistedProposals);
router.get('/my', protect, authorize('vendor'), getMyProposals);
router.get('/requirement/:requirementId', protect, getProposalsByRequirement);

router.get('/', protect, getProposals);
router.post('/', protect, authorize('vendor'), submitProposal);

router.put('/:id/shortlist', protect, authorize('procurement'), shortlistProposal);
router.patch('/:id/shortlist', protect, authorize('procurement'), shortlistProposal);

router.put('/:id/approve', protect, authorize('manager'), approveProposal);
router.patch('/:id/approve', protect, authorize('manager'), approveProposal);

router.put('/:id/reject', protect, authorize('manager', 'procurement'), rejectProposal);
router.patch('/:id/reject', protect, authorize('manager', 'procurement'), rejectProposal);

module.exports = router;
