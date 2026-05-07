const ResponseHandler = require("../utils/response.handler");

const errorMiddleware = (err, req, res, next) => {
  // Handle different types of errors
  if (err.name === "ValidationError") {
    return ResponseHandler.error(res, "Validation Error", 400, err.errors);
  }

  if (err.name === "UnauthorizedError") {
    return ResponseHandler.error(res, "Unauthorized Access", 401);
  }

  // Default error
  return ResponseHandler.error(res, err.message || "Internal Server Error");
};

module.exports = errorMiddleware;
