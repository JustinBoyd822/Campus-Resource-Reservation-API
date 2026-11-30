const { findAllUsers, createUser } = require('../models/userModel');
const { hashPassword } = require('../utils/password');

async function listUsers(req, res) {
  res.json(await findAllUsers());
}

async function addUser(req, res) {
  const { full_name, email, password, role } = req.body;
  const passwordHash = await hashPassword(password);

  const userId = await createUser({
    fullName: full_name,
    email,
    passwordHash,
    role: role || 'user'
  });

  res.status(201).json({ user_id: userId });
}

module.exports = { listUsers, addUser };
