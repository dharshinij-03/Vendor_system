const express = require('express');
const router = express.Router();
const {
  getRequirements,
  getRequirement,
  createRequirement,
  updateRequirement,
  approveRequirement,
  rejectRequirement,
  deleteRequirement,
  getPendingRequirements,
  getApprovedRequirements,
} = require('../controllers/requirementController');
const { protect, authorize } = require('../middleware/auth');

router.get('/pending', protect, authorize('manager', 'procurement'), getPendingRequirements);
router.get('/approved', protect, getApprovedRequirements);
router.get('/', protect, getRequirements);
router.post('/', protect, authorize('procurement'), createRequirement);
router.get('/:id', protect, getRequirement);
router.put('/:id', protect, authorize('procurement'), updateRequirement);
router.delete('/:id', protect, authorize('procurement'), deleteRequirement);

router.put('/:id/approve', protect, authorize('manager'), approveRequirement);
router.patch('/:id/approve', protect, authorize('manager'), approveRequirement);
router.put('/:id/reject', protect, authorize('manager'), rejectRequirement);
router.patch('/:id/reject', protect, authorize('manager'), rejectRequirement);

module.exports = router;
