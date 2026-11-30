// Route-specific validation. Each one runs after validateRequest.js has
// confirmed the required fields exist, and before any hashing or database work.

const httpError = require('../utils/httpError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_RESOURCE_NAME_LENGTH = 100;
const VALID_ROLES = ['user', 'admin'];

const isValidPassword = (password) =>
  typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH;

const badRequest = (next, message) => next(httpError(400, message));

const validateRegistration = (req, res, next) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email)) {
    return badRequest(next, 'email must be a valid email address');
  }
  if (!isValidPassword(password)) {
    return badRequest(next, `password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  next();
};

const validateNewUser = (req, res, next) => {
  const { password, role } = req.body;

  if (role && !VALID_ROLES.includes(role)) {
    return badRequest(next, "role must be 'user' or 'admin'");
  }
  if (!isValidPassword(password)) {
    return badRequest(next, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  next();
};

const validateNewResource = (req, res, next) => {
  const { resource_name, resource_type } = req.body;

  if (typeof resource_name !== 'string' || typeof resource_type !== 'string') {
    return badRequest(next, 'resource_name and resource_type must be text');
  }
  if (resource_name.length > MAX_RESOURCE_NAME_LENGTH) {
    return badRequest(next, `resource_name must be ${MAX_RESOURCE_NAME_LENGTH} characters or less`);
  }
  next();
};

const validateReservationTimes = (req, res, next) => {
  const start = new Date(req.body.start_time);
  const end = new Date(req.body.end_time);

  if (isNaN(start) || isNaN(end)) {
    return badRequest(next, 'start_time and end_time must be valid dates');
  }
  if (end <= start) {
    return badRequest(next, 'end_time must be after start_time');
  }
  next();
};

module.exports = {
  validateRegistration,
  validateNewUser,
  validateNewResource,
  validateReservationTimes
};
