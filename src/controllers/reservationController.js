const {
  findAllReservations,
  checkAvailability,
  createReservation
} = require('../models/reservationModel');
const httpError = require('../utils/httpError');

async function listReservations(req, res) {
  res.json(await findAllReservations());
}

// The time window is already checked by validateReservationTimes.
async function addReservation(req, res) {
  const { resource_id, start_time, end_time } = req.body;

  const availability = await checkAvailability(resource_id, start_time, end_time);

  // Users cannot reserve nonexistent resources
  if (!availability) {
    throw httpError(404, 'Resource not found');
  }

  // Overlapping reservations for the same resource are rejected
  if (availability.hasConflict) {
    throw httpError(409, 'Resource is already reserved for that time window');
  }

  const reservationId = await createReservation({
    userId: req.user.user_id, // from the JWT, not the request body
    resourceId: resource_id,
    startTime: start_time,
    endTime: end_time
  });

  res.status(201).json({ reservation_id: reservationId });
}

module.exports = { listReservations, addReservation };
