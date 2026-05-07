const ResponseHandler = require("../utils/response.handler");
const { verifyToken } = require("../utils/token");

const Staff = require("../models/staff");

const authMiddleware = async (req, res, next) => {
  // Get token from header
  const authHeader = req.headers.authorization;
  try {
    if (!authHeader) {
      return ResponseHandler.error(res, "No authorization token provided", 401);
    }

    // Verify token
    let decodedToken;
    try {
      // Token format: "Bearer <token>"
      const token = authHeader.split(" ")[1];

      decodedToken = verifyToken(token);
    } catch (tokenError) {
      if (tokenError.name === "TokenExpiredError") {
        return ResponseHandler.error(
          res,
          "Token has expired. Please login again.",
          401
        );
      }

      return ResponseHandler.error(
        res,
        "Invalid token. Please login again.",
        401
      );
    }

    const staff = await Staff.findById(decodedToken._id)
      .select("+authentication.password")
      .populate({
        path: "employmentInfo.roles",
        select: "name _id", // Include both name and _id
        model: "Role",
      });

    if (!staff) {
      return ResponseHandler.error(res, "User not found", 404);
    }

    // Check if staff is active
    if (staff.isActive === false) {
      return ResponseHandler.error(res, "Staff account is deactivated.", 401);
    }

    //filtering data
    // const response = staff.toObject();
    // delete response.authentication;

    req.staff = staff;

    next();
  } catch (error) {
    return ResponseHandler.error(
      res,
      "Authentication failed. Please try again.",
      500,
      error
    );
  }
};

module.exports = authMiddleware;