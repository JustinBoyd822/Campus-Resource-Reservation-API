const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const requireFields = require('../middleware/validateRequest');
const { validateReservationTimes } = require('../middleware/validators');
const { listReservations, addReservation } = require('../controllers/reservationController');

// Public
router.get('/', listReservations);

// Any logged-in user. The reservation is always made for that user.
router.post(
  '/',
  authenticate,
  requireFields(['resource_id', 'start_time', 'end_time']),
  validateReservationTimes,
  addReservation
);

module.exports = router;
