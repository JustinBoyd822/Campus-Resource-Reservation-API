const db = require('../db');

async function findAllReservations() {
  const [reservations] = await db.query(
    `SELECT reservation_id, user_id, resource_id, start_time, end_time,
            status, created_at, purpose
     FROM reservations`
  );
  return reservations;
}

// Checks in one query that the resource exists and whether an active
// reservation for it overlaps the time window.
// Returns null if the resource does not exist, otherwise { hasConflict }.
async function checkAvailability(resourceId, startTime, endTime) {
  const [rows] = await db.query(
    `SELECT EXISTS (
       SELECT 1 FROM reservations
       WHERE reservations.resource_id = resources.resource_id
         AND status = 'active'
         AND start_time < ? AND end_time > ?
     ) AS has_conflict
     FROM resources
     WHERE resource_id = ?`,
    [endTime, startTime, resourceId]
  );
  return rows[0] ? { hasConflict: Boolean(rows[0].has_conflict) } : null;
}

// Returns the new reservation_id.
async function createReservation({ userId, resourceId, startTime, endTime }) {
  const [result] = await db.query(
    `INSERT INTO reservations (user_id, resource_id, start_time, end_time)
     VALUES (?, ?, ?, ?)`,
    [userId, resourceId, startTime, endTime]
  );
  return result.insertId;
}

module.exports = { findAllReservations, checkAvailability, createReservation };
