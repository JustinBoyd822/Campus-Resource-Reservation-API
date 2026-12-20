// This file holds every SQL query that touches the reservations table.

const db = require('../db');

async function findAllReservations() {
  const [reservations] = await db.query(
    `SELECT reservation_id, user_id, resource_id, start_time, end_time,
            status, created_at, purpose
     FROM reservations`
  );
  return reservations;
}

// Answers two questions about a resource with one query:
//   1. Does the resource exist, and is it active?
//   2. Does an active reservation already overlap the time I want?
// Using one query instead of two saves a trip to the database on every booking.
//
// Two time windows overlap when the existing one starts before my end time
// AND ends after my start time. A booking that starts exactly when another
// one ends does not overlap, so back-to-back bookings are allowed.
// Cancelled and completed reservations are ignored because only 'active'
// ones block the resource.
//
// It returns null if the resource does not exist.
// Otherwise it returns { isActive, hasConflict }.
async function checkAvailability(resourceId, startTime, endTime) {
  const [rows] = await db.query(
    `SELECT EXISTS (
       SELECT 1 FROM reservations
       WHERE reservations.resource_id = resources.resource_id
         AND status = 'active'
         AND start_time < ? AND end_time > ?
     ) AS has_conflict, is_active
     FROM resources
     WHERE resource_id = ?`,
    [endTime, startTime, resourceId]
  );

  const resource = rows[0];
  if (!resource) return null;

  return {
    isActive: Boolean(resource.is_active),
    hasConflict: Boolean(resource.has_conflict)
  };
}

// Saves the reservation and returns the new reservation_id.
async function createReservation({ userId, resourceId, startTime, endTime }) {
  const [result] = await db.query(
    `INSERT INTO reservations (user_id, resource_id, start_time, end_time)
     VALUES (?, ?, ?, ?)`,
    [userId, resourceId, startTime, endTime]
  );
  return result.insertId;
}

module.exports = { findAllReservations, checkAvailability, createReservation };
