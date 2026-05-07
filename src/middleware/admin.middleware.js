const ResponseHandler = require("../utils/response.handler");
const Role = require("../models/role");

const adminMiddleware = async (req, res, next) => {
  try {
    const roles = req.staff?.employmentInfo?.roles;
    // Check if roles exist
    if (!roles || roles.length === 0) {
      return ResponseHandler.error(res, "No roles assigned to this user", 403);
    }
    // Fetch role details from the database
    const roleDocs = await Role.find({ _id: { $in: roles } });
    const roleNames = roleDocs.map((role) => role.name);

    // Check if user has "Admin" or "HR" role
    if (roleNames.includes("Admin") || roleNames.includes("HR")) {
      next();
    } else {
      return ResponseHandler.error(res, "You don't have permission", 403);
    }
  } catch (error) {
    return ResponseHandler.error(res, "You Don't have permission", 500);
  }
};

module.exports = adminMiddleware;