const jwt = require('jsonwebtoken');
const httpError = require('../utils/httpError');

// Verifies the JWT sent in the "Authorization: Bearer <token>" header.
// On success, the decoded payload (user_id, email, role) is attached to req.user.
module.exports = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next(httpError(401, 'Missing authorization header'));
  }

  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(httpError(401, 'Authorization header must be: Bearer <token>'));
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(httpError(401, 'Invalid token'));
  }

  next();
};
