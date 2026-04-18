const express = require('express');
const router = express.Router();
const { getEvaluations, getRankings, submitEvaluation, getEvaluation } = require('../controllers/evaluationController');
const { protect, authorize } = require('../middleware/auth');

router.get('/rankings', protect, getRankings);
router.get('/', protect, getEvaluations);
router.post('/', protect, authorize('procurement'), submitEvaluation);
router.get('/:id', protect, getEvaluation);

module.exports = router;
