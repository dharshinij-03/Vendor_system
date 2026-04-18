const express = require('express');
const router = express.Router();
const { getPayments, recordPayment, updatePayment, getPaymentSummary } = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

router.get('/my', protect, authorize('vendor'), getPayments);
router.get('/', protect, getPayments);
router.post('/', protect, authorize('procurement', 'manager'), recordPayment);
router.put('/:id', protect, authorize('procurement', 'manager'), updatePayment);
router.get('/summary/:agreementId', protect, getPaymentSummary);

module.exports = router;
