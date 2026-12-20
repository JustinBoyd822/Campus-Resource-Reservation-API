const express = require('express');
const router = express.Router();
const requireFields = require('../middleware/validateRequest');
const { validateRegistration, validateLogin } = require('../middleware/validators');
const { register, login } = require('../controllers/authController');

// Both routes are public, so there is no authentication step.
// The order is still the same each time: first check that the fields exist,
// then check their type and format, then run the controller.

// POST /auth/register
router.post(
  '/register',
  requireFields(['full_name', 'email', 'password']),
  validateRegistration,
  register
);

// POST /auth/login
router.post('/login', requireFields(['email', 'password']), validateLogin, login);

module.exports = router;
