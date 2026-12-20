const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const requireFields = require('../middleware/validateRequest');
const { validateReservation } = require('../middleware/validators');
const { listReservations, addReservation } = require('../controllers/reservationController');

// Anyone can see the reservations, so this route has no login check.
router.get('/', listReservations);

// Booking needs a login, but any logged-in user may do it.
// The order matters here:
//   1. authenticate: I check who the user is before I look at anything they sent.
//   2. requireFields: the three fields must exist.
//   3. validateReservation: the id and the times must be valid.
//   4. addReservation: the controller applies the booking rules.
// The reservation is always made for the user in the token, never for a
// user_id in the request body.
router.post(
  '/',
  authenticate,
  requireFields(['resource_id', 'start_time', 'end_time']),
  validateReservation,
  addReservation
);

module.exports = router;
