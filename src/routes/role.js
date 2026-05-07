const express = require("express");
const mongoose = require("mongoose");

const { validateRole } = require("../utils/validator");
const Role = require("../models/role");
const Staff = require("../models/staff");
const ResponseHandler = require("../utils/response.handler");

const roleRouter = express.Router();


/**
 * @route POST /api/v1/roles
 * @description This API is used to add roles
 * @access Admin only
 */
roleRouter.post("/roles", async (req, res, next) => {
  try {
    validateRole(req);

    // Check for existing role with same name
    const existingRole = await Role.findOne({ name: req.body.name });
    if (existingRole) {
      return ResponseHandler.error(
        res,
        "Role with this name already exists",
        409
      );
    }

    // Create and save new role
    const role = new Role({
      name: req.body.name,
      permissions: req.body.permissions,
      description: req.body.description,
      isActive: req.body.isActive ?? true, // Default to true if not provided
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const savedRole = await role.save();

    return ResponseHandler.success(
      res,
      savedRole,
      "Role created successfully",
      201
    );
  } catch (error) {
    next(error);
  }
});


/**
 * @route PATCH /api/v1/roles/:id
 * @description Update an existing role
 * @access Admin only
 */
roleRouter.patch("/roles/:id", async (req, res, next) => {
  const roleId = req.params.id;
  const { name, permissions, description, isActive } = req.body;

  try {
    validateRole(req);

    //Find the role by id
    const role = await Role.findById(roleId);

    if (!role) {
      return ResponseHandler.error(res, "Role not found", 404);
    }

    // If name is being updated, check for duplicates
    if (name && name !== role.name) {
      const existingRole = await Role.findOne({
        name,
        _id: { $ne: roleId },
      });

      if (existingRole) {
        return ResponseHandler.error(
          res,
          "Role with this name already exists",
          409
        );
      }
    }

    // Prepare update object with only provided fields
    const updateData = {
      ...(name && { name }),
      ...(permissions && { permissions }),
      ...(description && { description }),
      ...(isActive !== undefined && { isActive }),
      updatedAt: new Date(),
    };

    // Update role using findByIdAndUpdate for atomic operation
    const updatedRole = await Role.findByIdAndUpdate(
      roleId,
      { $set: updateData },
      {
        new: true, // Return updated document
        runValidators: true, // Run model validators
      }
    );

    return ResponseHandler.success(
      res,
      updatedRole,
      "Role updated successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});


/**
 * @route GET /api/v1/roles/:id
 * @description Get an existing active role
 * @access Admin only
 */
roleRouter.get("/roles", async (req, res, next) => {
  try {
    //Finding active roles
    const availableRoles = await Role.find({ isActive: true })
      .select(["_id", "name", "description", "permissions"])
      .lean();

    // Checking if roles are available or not
    if (!availableRoles || availableRoles.length === 0) {
      return ResponseHandler.error(res, "No active roles found", 404);
    }

    return ResponseHandler.success(
      res,
      availableRoles,
      "Roles found successfully",
      200
    );
  } catch (error) {
    //passing error to common error handler middleware
    next(error);
  }
});


/**
 * @route DELETE /api/v1/roles/:id
 * @description Permanently delete an existing role
 * @access Admin only
 */
roleRouter.delete("/roles/:id", async (req, res, next) => {
  const roleId = req.params.id;

  try {
    // Validate role ID format (assuming using Mongoose)
    if (!mongoose.Types.ObjectId.isValid(roleId)) {
      return ResponseHandler.error(res, "Invalid role ID format", 400);
    }

    // Find the role first to verify its existence
    const existingRole = await Role.findById(roleId);

    // Check if role exists
    if (!existingRole) {
      return ResponseHandler.error(res, "Role not found", 404);
    }

    // Check if the role is currently assigned to any staff
    const staffWithRole = await Staff.countDocuments({ 
      'employmentInfo.roles': roleId 
    });

    if (staffWithRole > 0) {
      return ResponseHandler.error(
        res, 
        "Cannot delete role. It is currently assigned to active staff members.", 
        400
      );
    }

    // Perform hard delete
    const deletedRole = await Role.findByIdAndDelete(roleId);

    return ResponseHandler.success(
      res,
      deletedRole,
      "Role deleted permanently",
      200
    );
  } catch (error) {
    // Pass to error handling middleware
    next(error);
  }
});

module.exports = roleRouter;