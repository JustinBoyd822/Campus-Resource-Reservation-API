const db = require('../db');

// password_hash is deliberately left out of this list so it is never returned.
async function findAllUsers() {
  const [users] = await db.query(
    'SELECT user_id, full_name, email, role, created_at FROM users'
  );
  return users;
}

// Returns only the fields login needs, or null if no user has that email.
async function findUserForLogin(email) {
  const [users] = await db.query(
    'SELECT user_id, email, role, password_hash FROM users WHERE email = ?',
    [email]
  );
  return users[0] || null;
}

// Used by both registration and admin user creation. Returns the new user_id.
async function createUser({ fullName, email, passwordHash, role }) {
  const [result] = await db.query(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [fullName, email, passwordHash, role]
  );
  return result.insertId;
}

module.exports = { findAllUsers, findUserForLogin, createUser };
