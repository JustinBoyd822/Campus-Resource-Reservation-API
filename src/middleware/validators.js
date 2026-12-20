// This file checks what the client sent before anything else happens.
// By the time a request gets here, validateRequest.js has already confirmed
// that the required fields exist. Here I check that they are the right type,
// the right length and the right format.
//
// I do this before hashing a password or touching the database for two reasons.
// Bad input should be rejected as cheaply as possible, and MySQL should never
// see a value it cannot handle. Without these checks, a bad value either caused
// a 500 error or, worse, was accepted and saved.

const httpError = require('../utils/httpError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const VALID_ROLES = ['user', 'admin'];

// These limits match the column sizes in milestone2_schema.sql.
// I hold resource_name to 100 characters, which is a little under its VARCHAR(120).
const MAX_FULL_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 150;
const MAX_RESOURCE_NAME_LENGTH = 100;
const MAX_RESOURCE_TYPE_LENGTH = 50;
const MAX_LOCATION_LENGTH = 120;

// Accepted date formats: "2026-12-01 10:00:00" or "2026-12-01T10:00:00".
// Seconds are optional. A "Z" or an offset like "+02:00" is also allowed.
// A time with no offset is read in the server's time zone.
const DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

// Sends a 400 to the error handler with the message I give it.
const sendBadRequest = (next, message) => next(httpError(400, message));

const isString = (value) => typeof value === 'string';

// JavaScript quietly turns February 30 into March 2, so I cannot trust
// new Date() alone. I build the date and check that the month and day
// did not change.
const isRealCalendarDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

// Turns a date string into a Date object. It returns null when the text is
// not a real date and time, so the caller only has to check for null.
const parseDateTime = (value) => {
  if (!isString(value)) return null;

  const text = value.trim();
  const match = DATE_TIME_PATTERN.exec(text);
  if (!match) return null;

  // The seconds group is optional, so a missing one counts as 0.
  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map((part) => (part === undefined ? 0 : Number(part)));

  // MySQL DATETIME only supports the years 1000 to 9999.
  if (year < 1000) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (!isRealCalendarDate(year, month, day)) return null;

  const date = new Date(text.replace(' ', 'T'));
  return isNaN(date) ? null : date;
};

// Accepts 5 or "5". Anything else becomes NaN, which the caller rejects.
const toWholeNumber = (value) => {
  if (typeof value === 'number') return value;
  if (isString(value) && /^\d+$/.test(value.trim())) return Number(value);
  return NaN;
};

// Registration and admin user creation need the same three checks,
// so they share this function. It returns an error message, or null if
// everything is fine.
const checkUserFields = ({ full_name, email, password }) => {
  if (!isString(full_name) || full_name.length > MAX_FULL_NAME_LENGTH) {
    return `full_name must be text of ${MAX_FULL_NAME_LENGTH} characters or less`;
  }

  const emailIsValid =
    isString(email) && EMAIL_PATTERN.test(email) && email.length <= MAX_EMAIL_LENGTH;
  if (!emailIsValid) {
    return 'email must be a valid email address';
  }

  if (!isString(password) || password.length < MIN_PASSWORD_LENGTH) {
    return `password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }

  return null;
};

const validateRegistration = (req, res, next) => {
  const message = checkUserFields(req.body);
  if (message) return sendBadRequest(next, message);
  next();
};

// Same checks as registration, plus the role. The role is optional here
// because an admin may leave it out and get the default.
const validateNewUser = (req, res, next) => {
  const message = checkUserFields(req.body);
  if (message) return sendBadRequest(next, message);

  const { role } = req.body;
  if (role !== undefined && !VALID_ROLES.includes(role)) {
    return sendBadRequest(next, "role must be 'user' or 'admin'");
  }
  next();
};

// Login only needs to know that both values are text. I do not check the
// email format or the password length here. A wrong value just fails to
// match, and the user gets the same 401 either way.
// The type check matters because an array or object in the email field
// used to be passed straight to the SQL query.
const validateLogin = (req, res, next) => {
  const { email, password } = req.body;

  if (!isString(email) || !isString(password)) {
    return sendBadRequest(next, 'email and password must be text');
  }
  next();
};

const validateNewResource = (req, res, next) => {
  const { resource_name, resource_type, location } = req.body;

  if (!isString(resource_name) || !isString(resource_type)) {
    return sendBadRequest(next, 'resource_name and resource_type must be text');
  }
  if (resource_name.length > MAX_RESOURCE_NAME_LENGTH) {
    return sendBadRequest(next, `resource_name must be ${MAX_RESOURCE_NAME_LENGTH} characters or less`);
  }
  if (resource_type.length > MAX_RESOURCE_TYPE_LENGTH) {
    return sendBadRequest(next, `resource_type must be ${MAX_RESOURCE_TYPE_LENGTH} characters or less`);
  }

  // Location is optional, so I only check it when the client sent one.
  const locationWasSent = location !== undefined && location !== null;
  if (locationWasSent && (!isString(location) || location.length > MAX_LOCATION_LENGTH)) {
    return sendBadRequest(next, `location must be text of ${MAX_LOCATION_LENGTH} characters or less`);
  }
  next();
};

// This one also changes the request. After the checks pass, it replaces
// resource_id with a number and the two times with Date objects. That way
// the controller and the database always get values I already checked,
// and a "Z" timestamp comes back from GET exactly as it was sent.
const validateReservation = (req, res, next) => {
  const { resource_id, start_time, end_time } = req.body;

  const resourceId = toWholeNumber(resource_id);
  if (!Number.isInteger(resourceId) || resourceId < 1) {
    return sendBadRequest(next, 'resource_id must be a positive whole number');
  }

  const start = parseDateTime(start_time);
  const end = parseDateTime(end_time);
  if (!start || !end) {
    return sendBadRequest(
      next,
      'start_time and end_time must be valid dates like "2026-12-01 10:00:00"'
    );
  }
  if (end <= start) {
    return sendBadRequest(next, 'end_time must be after start_time');
  }

  req.body.resource_id = resourceId;
  req.body.start_time = start;
  req.body.end_time = end;
  next();
};

module.exports = {
  validateRegistration,
  validateNewUser,
  validateLogin,
  validateNewResource,
  validateReservation
};
