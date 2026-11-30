const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const requireFields = require('../middleware/validateRequest');
const { validateNewResource } = require('../middleware/validators');
const { listResources, addResource } = require('../controllers/resourceController');

// Public
router.get('/', listResources);

// Admin only
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  requireFields(['resource_name', 'resource_type']),
  validateNewResource,
  addResource
);

module.exports = router;
