const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createUser, findUserForLogin } = require('../models/userModel');
const { hashPassword } = require('../utils/password');
const httpError = require('../utils/httpError');

// Creates a new account.
// The role is always 'user', even if the request asks for 'admin'.
// I do not want anyone to make themselves an admin, so an admin has to be
// promoted directly in the database.
// A duplicate email is handled in userModel.createUser, so I do not need a
// try/catch here.
async function register(req, res) {
  const { full_name, email, password } = req.body;

  const passwordHash = await hashPassword(password);
  const userId = await createUser({ fullName: full_name, email, passwordHash, role: 'user' });

  res.status(201).json({ user_id: userId, role: 'user' });
}

// Checks the email and password, then returns a token that lasts one hour.
async function login(req, res) {
  const { email, password } = req.body;
  const user = await findUserForLogin(email);

  // A user is allowed in only if the account exists, it has a password, and
  // the password matches. The sample users from the schema have no
  // password_hash, so they can never log in.
  const hasPassword = user && user.password_hash;
  const passwordMatches = hasPassword
    ? await bcrypt.compare(password, user.password_hash)
    : false;

  // I use the same message when the email is unknown and when the password
  // is wrong. A different message would tell an attacker which emails are
  // registered.
  if (!passwordMatches) {
    throw httpError(401, 'Invalid email or password');
  }

  // The token carries the id and role, so later requests do not need to look
  // the user up again just to check what they are allowed to do.
  const token = jwt.sign(
    { user_id: user.user_id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  res.json({ token });
}

module.exports = { register, login };
