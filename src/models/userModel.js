// This file holds every SQL query that touches the users table.
// The controllers decide what should happen, and this file only talks to MySQL.

const db = require('../db');
const httpError = require('../utils/httpError');

// I list the columns by name instead of using SELECT *. That way
// password_hash can never be sent back to the client by accident.
async function findAllUsers() {
  const [users] = await db.query(
    'SELECT user_id, full_name, email, role, created_at FROM users'
  );
  return users;
}

// Login is the only place that needs password_hash, so it gets its own query.
// It returns the user, or null if no user has that email.
async function findUserForLogin(email) {
  const [users] = await db.query(
    'SELECT user_id, email, role, password_hash FROM users WHERE email = ?',
    [email]
  );
  return users[0] || null;
}

// Both registration and admin user creation use this, and it returns the new user_id.
// The email column is UNIQUE, so MySQL refuses a duplicate with ER_DUP_ENTRY.
// I turn that into a 409 here, in one place, so both routes give the same
// answer. Before this, only registration handled it, and the admin route
// returned a 500.
async function createUser({ fullName, email, passwordHash, role }) {
  try {
    const [result] = await db.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [fullName, email, passwordHash, role]
    );
    return result.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw httpError(409, 'A user with that email already exists');
    }
    // Any other database error is unexpected, so I pass it on unchanged.
    throw err;
  }
}

module.exports = { findAllUsers, findUserForLogin, createUser };
