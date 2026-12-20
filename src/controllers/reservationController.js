const {
  findAllReservations,
  checkAvailability,
  createReservation
} = require('../models/reservationModel');
const httpError = require('../utils/httpError');

async function listReservations(req, res) {
  res.json(await findAllReservations());
}

// Makes a reservation for the logged-in user.
// By the time this runs, validateReservation has already checked the id and
// the times, so this function only applies the booking rules.
async function addReservation(req, res) {
  const { resource_id, start_time, end_time } = req.body;

  const availability = await checkAvailability(resource_id, start_time, end_time);

  // I check the rules from most basic to most specific, and each one stops the
  // request with its own status code.

  // 404: the resource does not exist.
  if (!availability) {
    throw httpError(404, 'Resource not found');
  }

  // 409: the resource exists but has been deactivated, so nobody can book it.
  if (!availability.isActive) {
    throw httpError(409, 'Resource is not available for reservations');
  }

  // 409: someone else already has the resource during part of this time.
  if (availability.hasConflict) {
    throw httpError(409, 'Resource is already reserved for that time window');
  }

  const reservationId = await createReservation({
    userId: req.user.user_id, // from the token, never from the request body
    resourceId: resource_id,
    startTime: start_time,
    endTime: end_time
  });

  res.status(201).json({ reservation_id: reservationId });
}

module.exports = { listReservations, addReservation };
