const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createUser, findUserForLogin } = require('../models/userModel');
const { hashPassword } = require('../utils/password');
const httpError = require('../utils/httpError');

// Creates a new user with a hashed password. Role is always 'user';
// an admin has to be promoted in the database.
async function register(req, res) {
  const { full_name, email, password } = req.body;
  const passwordHash = await hashPassword(password);

  let userId;
  try {
    userId = await createUser({ fullName: full_name, email, passwordHash, role: 'user' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw httpError(409, 'A user with that email already exists');
    }
    throw err;
  }

  res.status(201).json({ user_id: userId, role: 'user' });
}

// Verifies email + password and returns a JWT.
async function login(req, res) {
  const { email, password } = req.body;
  const user = await findUserForLogin(email);

  // Same message for "no such user" and "wrong password" so the API
  // does not reveal which emails are registered.
  // Users with no password_hash (older seed data) cannot log in.
  const passwordMatches =
    user && user.password_hash
      ? await bcrypt.compare(String(password), user.password_hash)
      : false;

  if (!passwordMatches) {
    throw httpError(401, 'Invalid email or password');
  }

  const token = jwt.sign(
    { user_id: user.user_id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  res.json({ token });
}

module.exports = { register, login };
