// Creates an error that errorHandler.js turns into a { "error": message } response.
module.exports = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};
