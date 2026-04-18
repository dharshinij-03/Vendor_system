const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { register, login, getMe, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['vendor', 'procurement', 'manager', 'admin']).withMessage('Invalid role'),
], validate, register);

router.post('/login', [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
  body('role')
    .notEmpty().withMessage('Select your role to continue')
    .isIn(['vendor', 'procurement', 'manager', 'admin']).withMessage('Invalid role'),
], validate, login);

router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);

module.exports = router;
