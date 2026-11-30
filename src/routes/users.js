const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const requireFields = require('../middleware/validateRequest');
const { validateNewUser } = require('../middleware/validators');
const { listUsers, addUser } = require('../controllers/userController');

// Both routes are admin only. Regular users sign up through POST /auth/register.
router.get('/', authenticate, requireRole('admin'), listUsers);

router.post(
  '/',
  authenticate,
  requireRole('admin'),
  requireFields(['full_name', 'email', 'password']),
  validateNewUser,
  addUser
);

module.exports = router;
