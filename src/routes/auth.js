const express = require('express');
const router = express.Router();
const requireFields = require('../middleware/validateRequest');
const { validateRegistration } = require('../middleware/validators');
const { register, login } = require('../controllers/authController');

// POST /auth/register
router.post(
  '/register',
  requireFields(['full_name', 'email', 'password']),
  validateRegistration,
  register
);

// POST /auth/login
router.post('/login', requireFields(['email', 'password']), login);

module.exports = router;
