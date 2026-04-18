const express = require('express');
const router = express.Router();
const {
  getVendors,
  getVendor,
  updateVendor,
  approveVendor,
  rejectVendor,
  deactivateVendor,
  getMyVendor,
} = require('../controllers/vendorController');
const { protect, authorize } = require('../middleware/auth');

router.get('/me', protect, authorize('vendor'), getMyVendor);
router.get('/', protect, authorize('admin', 'manager', 'procurement'), getVendors);
router.get('/:id', protect, getVendor);
router.put('/:id', protect, updateVendor);
router.put('/:id/approve', protect, authorize('procurement'), approveVendor);
router.patch('/:id/approve', protect, authorize('procurement'), approveVendor);
router.put('/:id/reject', protect, authorize('procurement'), rejectVendor);
router.patch('/:id/reject', protect, authorize('procurement'), rejectVendor);
router.put('/:id/deactivate', protect, authorize('admin', 'procurement'), deactivateVendor);

module.exports = router;
