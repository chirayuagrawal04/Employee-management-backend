const express = require("express");
const { validationResult } = require("express-validator");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");
const {
  validateChangePasswordUpdate,
  validateEmailUpdate,
  validatePasswordUpdate,
  validateProfileUpdate,
  validateSearchProfile,
} = require("../middleware/profile.middleware");
const { hashPassword } = require("../utils/passwordHash");
const ResponseHandler = require("../utils/response.handler");

const Staff = require("../models/staff");
const Attendance = require("../models/attendance");
const StaffLeave = require("../models/staffLeave");
const EmailService = require("../utils/emailService");
const { EMAIL_TYPES } = require("../constants/constant");

const profileRouter = express.Router();

/**
 * @route GET /api/v1/profile/view
 * @description This API is used to provide profile details
 * @access All
 */
profileRouter.get("/view", authMiddleware, async (req, res, next) => {
  try {
    let response = req.staff.toObject();
    delete response.authentication;
    delete response.createdAt;
    delete response.updatedAt;
    delete response.__v;

    return ResponseHandler.success(
      res,
      response,
      "Profile viewed Successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route PATCH /api/v1/profile/update
 * @description This API is used to Update profile like personal information and emergency contact
 * @access All
 */
profileRouter.patch("/update", authMiddleware, async (req, res, next) => {
  const { staff, body } = req;
  const { personalInfo, emergencyContacts } = body;
  try {
    const updateData = {
      ...(personalInfo && { personalInfo }),
      ...(emergencyContacts && { emergencyContacts }),
    };

    // Perform the update operation in the database
    const updatedStaff = await Staff.findByIdAndUpdate(
      staff._id,
      { $set: updateData },
      { new: true }
    );

    // If staff not found
    if (!updatedStaff) {
      return ResponseHandler.error(res, "Employee not found.", 404);
    }

    return ResponseHandler.success(
      res,
      updatedStaff,
      "Profile updated successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route PATCH /api/v1/profile/update/:id
 * @description This API is used to Update profile of the employee
 * @access Admin
 */
profileRouter.patch(
  "/update/:id",
  authMiddleware,
  adminMiddleware,
  validateProfileUpdate,
  async (req, res, next) => {
    try {
      // Check validation results
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      const { id } = req.params;
      const {
        personalInfo,
        emergencyContacts,
        employmentInfo,
        documents,
        isActive,
        workingHours,
      } = req.body;

      //creating updated data
      const updateData = {
        ...(personalInfo && { personalInfo }),
        ...(emergencyContacts && { emergencyContacts }),
        ...(employmentInfo && { employmentInfo }),
        ...(documents && { documents }),
        ...(workingHours && { workingHours }),
        ...(typeof isActive === "boolean" && { isActive }),
      };

      // Check if update data is empty
      if (Object.keys(updateData).length === 0) {
        return ResponseHandler.error(res, "No valid update data provided", 400);
      }

      // Perform the update operation in the database
      const updatedStaff = await Staff.findOneAndUpdate(
        { _id: id },
        { $set: updateData },
        { new: true, runValidators: true, context: "query" }
      );

      // If staff not found
      if (!updatedStaff) {
        return ResponseHandler.error(res, "Employee not found.", 404);
      }

      return ResponseHandler.success(
        res,
        updatedStaff,
        "Profile updated successfully",
        200
      );
    } catch (error) {
      if (error.name === "ValidationError") {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          error.errors
        );
      }

      if (error.name === "MongoError" && error.code === 11000) {
        return ResponseHandler.error(res, "Duplicate field value entered", 400);
      }
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/profile/updateIsActive/:employeeId
 * @description This API is used to toggle the is active status
 * @access Admin, HR
 */
profileRouter.patch(
  "/updateIsActive/:id",
  authMiddleware,
  adminMiddleware,
  async (req, res, next) => {
    const { id } = req.params;

    try {
      const staffDetails = await Staff.findOne({ employeeId: id })
        .select("+authentication.password")
        .lean();

      //Checking data exists or not
      if (!staffDetails) {
        return ResponseHandler.error(res, "Employee does not exists", 404);
      }

      const updatedData = {
        ...staffDetails,
        isActive: !staffDetails?.isActive,
      };

      const updatedStaffDetails = await Staff.findOneAndUpdate(
        { employeeId: id },
        { $set: updatedData },
        {
          new: true, // Return updated document
          runValidators: true, // Run model validators
        }
      );

      return ResponseHandler.success(
        res,
        updatedStaffDetails,
        "Status updated successfully",
        200
      );
    } catch (error) {
      next();
    }
  }
);

/**
 * @route PATCH /api/v1/profile/updateEmail/:employeeId
 * @description This API is used to update the email of the staff
 * @access Admin, HR
 */
profileRouter.patch(
  "/updateEmail/:employeeId",
  authMiddleware,
  adminMiddleware,
  validateEmailUpdate,
  async (req, res, next) => {
    try {
      // Check validation results
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      const { employeeId } = req.params;
      const { email } = req.body;

      // Update email using atomic operation
      const updatedStaff = await Staff.findOneAndUpdate(
        {
          employeeId,
        },
        {
          $set: {
            "personalInfo.email": email,
          },
        },
        {
          new: true,
          runValidators: true,
          context: "query",
          select: "-authentication.password", // Excluding sensitive data
        }
      );

      if (!updatedStaff) {
        return ResponseHandler.error(
          res,
          "Employee not found or no longer active",
          404
        );
      }

      return ResponseHandler.success(
        res,
        updatedStaff,
        "Status updated successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/profile/updatePassword/:employeeId
 * @description This API is used to update the password of the staff
 * @access Admin, HR
 */
profileRouter.patch(
  "/updatePassword/:employeeId",
  authMiddleware,
  adminMiddleware,
  validatePasswordUpdate,
  async (req, res, next) => {
    try {
      // Check validation results
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      const { employeeId } = req.params;
      const { password } = req.body;

      // Hash password
      const hashedPassword = await hashPassword(password);

      // Update hash password using atomic operation
      const updatedStaff = await Staff.findOneAndUpdate(
        {
          employeeId,
        },
        {
          $set: {
            "authentication.password": hashedPassword,
          },
        },
        {
          new: true,
          runValidators: true,
          context: "query",
          select: "-authentication.password", // Excluding sensitive data
        }
      );

      if (!updatedStaff) {
        return ResponseHandler.error(
          res,
          "Employee not found or no longer active",
          404
        );
      }

      return ResponseHandler.success(
        res,
        updatedStaff,
        "Status updated successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/profile/changePassword
 * @description This API is used to change the password
 * @access All
 */
profileRouter.patch(
  "/changePassword",
  authMiddleware,
  validateChangePasswordUpdate,
  async (req, res, next) => {
    try {
      // Check validation results
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      const { employeeId } = req.staff;
      const { password } = req.body;

      // Hash password
      const hashedPassword = await hashPassword(password);

      // Update hash password using atomic operation
      const updatedStaff = await Staff.findOneAndUpdate(
        {
          employeeId,
        },
        {
          $set: {
            "authentication.password": hashedPassword,
          },
        },
        {
          new: true,
          runValidators: true,
          context: "query",
          select: "-authentication.password", // Excluding sensitive data
        }
      );

      if (!updatedStaff) {
        return ResponseHandler.error(
          res,
          "Employee not found or no longer active",
          404
        );
      }

      // const response = updatedStaff.toObject();
      // delete response.authentication;

      // Send welcome email with credentials
      await EmailService.sendEmail({
        to: [req.staff.personalInfo.email],
        type: EMAIL_TYPES.PASSWORD_CHANGED,
        context: {
          name: req.staff.personalInfo.firstName,
        },
      });

      return ResponseHandler.success(
        res,
        null,
        "Password updated successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/profile/search
 * @desc    Search staff using a single search parameter across multiple fields
 * @access  Private
 */
profileRouter.get(
  "/search",
  authMiddleware,
  adminMiddleware,
  validateSearchProfile,
  async (req, res, next) => {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ResponseHandler.error(
          res,
          "Validation Error",
          400,
          errors.array()
        );
      }

      // Extract query parameters
      const { search = "", limit = 10, page = 1 } = req.query;

      // Build search query
      const searchQuery = { isActive: true }; // Default to active staff only

      // If search term is provided, create a complex query to search across multiple fields
      if (search && search.trim() !== "") {
        const searchRegex = new RegExp(search, "i");
        searchQuery.$or = [
          { "personalInfo.firstName": searchRegex },
          { "personalInfo.lastName": searchRegex },
          { "employmentInfo.position": searchRegex },
          { "employmentInfo.department": searchRegex },
          { "personalInfo.email": searchRegex },
          { employeeId: searchRegex },
        ];
      }

      // Calculate pagination
      const skip = (page - 1) * parseInt(limit);

      // Execute query with projection to return only specified fields
      const staff = await Staff.find(searchQuery)
        .select(
          "_id employeeId personalInfo.firstName personalInfo.lastName employmentInfo.position"
        )
        .skip(skip)
        .limit(parseInt(limit))
        .lean();

      // Count total matching documents for pagination info
      const total = await Staff.countDocuments(searchQuery);

      // Format the response to include only _id, name, and position
      // const formattedStaff = staff.map((s) => ({
      //   _id: s._id,
      //   name: `${s.personalInfo.firstName} ${s.personalInfo.lastName}`,
      //   position: s.employmentInfo.position,
      // }));

      // Return formatted response with pagination info
      const responseData = {
        data: staff,
        pagination: {
          total,
          pages: Math.ceil(total / limit),
          page: parseInt(page),
        },
      };

      return ResponseHandler.success(
        res,
        responseData,
        "searched Profile successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   PUT /api/v1/profile/location/:id
 * @desc    Update location of the staff (office or home)
 * @access  Private
 */
profileRouter.put("/location/:id", authMiddleware, async (req, res, next) => {
  try {
    const { location } = req.body;

    if (!location || !["office", "remote"].includes(location)) {
      return ResponseHandler.error(
        res,
        'Invalid location value. Must be "office" or "remote".',
        400
      );
    }

    // Find the staff member
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      return ResponseHandler.error(res, "User not found", 404);
    }

    // Update work location
    staff.location = location;

    const updatedStaff = await staff.save();

    const responseData = {
      id: updatedStaff._id,
      employeeId: updatedStaff.employeeId,
      fullName: `${updatedStaff.personalInfo.firstName} ${updatedStaff.personalInfo.lastName}`,
      location: updatedStaff.location,
    };

    return ResponseHandler.success(
      res,
      responseData,
      "Location updated successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/v1/profile/location
 * @desc    Provide the staff details about the location with aggregate information.
 * @access  Private
 */
profileRouter.get("/location", authMiddleware, async (req, res, next) => {
  try {
    const { location, page = 1, limit = 10, department, search } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build match stage for filtering
    const matchStage = { isActive: true };

    // Add location filter if provided
    if (location && ["office", "remote"].includes(location)) {
      matchStage.location = location;
    }

    // Add department filter if provided
    if (department) {
      matchStage["employmentInfo.department"] = department;
    }

    // Add name search if provided
    if (search) {
      matchStage.$or = [
        { "personalInfo.firstName": { $regex: search, $options: "i" } },
        { "personalInfo.lastName": { $regex: search, $options: "i" } },
      ];
    }

    // Count total before pagination for metadata
    const totalCount = await Staff.countDocuments(matchStage);

    // Get paginated results with staff details
    const staffList = await Staff.aggregate([
      // Filter stage
      { $match: matchStage },
      // Project only needed fields
      {
        $project: {
          employeeId: 1,
          fullName: {
            $concat: ["$personalInfo.firstName", " ", "$personalInfo.lastName"],
          },
          email: "$personalInfo.email",
          department: "$employmentInfo.department",
          position: "$employmentInfo.position",
          location: 1,
          isActive: 1,
        },
      },
      // Sort by name
      { $sort: { fullName: 1 } },
      // Apply pagination
      { $skip: skip },
      { $limit: parseInt(limit) },
    ]);

    // Count by location (office/remote) for the filtered results
    const locationCounts = await Staff.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: "$location",
          count: { $sum: 1 },
        },
      },
    ]);

    // Process count results
    let officeCount = 0;
    let remoteCount = 0;

    locationCounts.forEach((item) => {
      if (item._id === "office") {
        officeCount = item.count;
      } else if (item._id === "remote") {
        remoteCount = item.count;
      }
    });

    const responseData = {
      staff: staffList,
      counts: {
        office: officeCount,
        remote: remoteCount,
        total: totalCount,
      },
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(totalCount / parseInt(limit)),
        totalResults: totalCount,
      },
    };

    return ResponseHandler.success(
      res,
      responseData,
      "Location fetched Successfully",
      200
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/v1/profile
 * @desc    paginated list of staff with basic information
 * @access  Admin
 */
profileRouter.get(
  "/",
  // authMiddleware, adminMiddleware,
  async (req, res, next) => {
    try {
      // Get pagination parameters from query string with defaults
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      // Optional filters
      const filter = {};
      if (req.query.department) {
        filter["employmentInfo.department"] = req.query.department;
      }

      // Get total count for pagination
      const totalStaff = await Staff.countDocuments(filter);

      // Query staff with pagination and selected fields
      const staffList = await Staff.find(filter)
        .select(
          "employeeId personalInfo.firstName personalInfo.lastName employmentInfo.position"
        )
        .skip(skip)
        .limit(limit)
        .lean();

      // Format response
      const formattedStaff = staffList.map((staff) => ({
        employeeId: staff.employeeId,
        firstName: staff.personalInfo.firstName,
        lastName: staff.personalInfo.lastName,
        position: staff.employmentInfo.position,
        // Include ID for linking to detail view
        id: staff._id,
      }));

      const responseData = {
        data: formattedStaff,
        pagination: {
          total: totalStaff,
          page,
          limit,
          pages: Math.ceil(totalStaff / limit),
        },
      };

      // Return response with pagination metadata
      return ResponseHandler.success(
        res,
        responseData,
        "Data fetched successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route   GET /api/v1/profile/view/:id
 * @desc    This API is used to provide profile details
 * @access  Admin
 */
profileRouter.get(
  "/view/:id",
  // authMiddleware,
  // adminMiddleware,
  async (req, res, next) => {
    try {
      const staffId = req.params.id;

      // Find staff by ID and exclude authentication field
      const staff = await Staff.findById(staffId)
        // .select("-authentication.password")
        .populate("employmentInfo.roles", "name")
        .populate(
          "employmentInfo.reportsTo",
          "employeeId personalInfo.firstName personalInfo.lastName employmentInfo.position"
        )
        .lean();

      if (!staff) {
        return ResponseHandler.error(res, "Profile not found", 404);
      }

      delete staff.authentication;

      return ResponseHandler.success(
        res,
        staff,
        "Profile fetched successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/profile/monthly-stats
 * @description Get monthly statistics for the user (attendance, leave, working hours)
 * @access All authenticated users
 */
profileRouter.get("/monthly-stats", authMiddleware, async (req, res, next) => {
  try {
    // Get month and year from query params, default to current month
    const { month, year: yearParam } = req.query;
    let queryDate;

    if (month && yearParam) {
      // Create date using UTC to avoid timezone issues
      const monthNum = parseInt(month, 10);
      const yearNum = parseInt(yearParam, 10);

      // Validate inputs
      if (isNaN(monthNum) || monthNum < 1 || monthNum > 12 || isNaN(yearNum)) {
        return ResponseHandler.error(
          res,
          "Invalid date format. Please provide valid month (1-12) and year",
          400
        );
      }

      // Set to first day of month at midnight UTC
      queryDate = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0));
    } else {
      // Default to current month - first day at midnight UTC
      const now = new Date();
      queryDate = new Date(
        Date.UTC(now.getFullYear(), now.getMonth(), 1, 0, 0, 0)
      );
    }

    // First day of the month (UTC)
    const startOfMonth = new Date(
      Date.UTC(
        queryDate.getUTCFullYear(),
        queryDate.getUTCMonth(),
        1,
        0,
        0,
        0,
        0
      )
    );

    // Last day of the month (UTC)
    const endOfMonth = new Date(
      Date.UTC(
        queryDate.getUTCFullYear(),
        queryDate.getUTCMonth() + 1,
        0,
        23,
        59,
        59,
        999
      )
    );

    // Calculate the first day of the week (Sunday) containing the 1st of the month
    const startOfFirstWeek = new Date(startOfMonth);
    const firstDayOfWeek = startOfFirstWeek.getUTCDay();
    startOfFirstWeek.setUTCDate(startOfFirstWeek.getUTCDate() - firstDayOfWeek);

    // Calculate the last day of the week (Saturday) containing the last day of the month
    const endOfLastWeek = new Date(endOfMonth);
    const lastDayOfWeek = endOfLastWeek.getUTCDay();
    const daysToAdd = 6 - lastDayOfWeek; // Calculate days to add to reach Saturday
    endOfLastWeek.setUTCDate(endOfLastWeek.getUTCDate() + daysToAdd);

    // DEBUGGING: Print the full range in a human-readable format
    const options = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };

    // Get the current staff user
    const staffId = req.staff._id;

    // Get attendance data for the extended period
    const attendanceRecords = await Attendance.find({
      staff: staffId,
      date: {
        $gte: startOfFirstWeek,
        $lte: endOfLastWeek,
      },
    }).lean();

    // Get leave data for the extended period
    const leaveRecords = await StaffLeave.find({
      staff: staffId,
      date: {
        $gte: startOfFirstWeek,
        $lte: endOfLastWeek,
      },
      status: "approved",
    }).lean();

    // Process attendance data
    const attendanceData = attendanceRecords.map((record) => ({
      date: new Date(record.date).toISOString().split("T")[0],
      checkIn: record.checkIn.time,
      checkOut: record.checkOut?.time || null,
      status: record.status,
      workHours: record.workHours,
      isComplete: record.status === "completed",
    }));

    // Process leave data
    const leaveData = leaveRecords.map((record) => ({
      date: new Date(record.date).toISOString().split("T")[0],
      reason: record.reason,
    }));

    // Create calendar structure - start with empty object
    const calendarData = {};
    const targetMonth = queryDate.getUTCMonth();

    // Generate dates from start of first week to end of last week
    const currentDate = new Date(startOfFirstWeek);

    // Loop through all dates in our calendar range
    while (currentDate <= endOfLastWeek) {
      const dateStr = currentDate.toISOString().split("T")[0];

      // Get day name
      const dayOfWeek = currentDate.getUTCDay();
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const dayName = dayNames[dayOfWeek];

      // Flag whether this date is in the target month (for UI highlighting)
      const isCurrentMonth = currentDate.getUTCMonth() === targetMonth;

      calendarData[dateStr] = {
        date: dateStr,
        dayOfWeek: dayOfWeek,
        dayName: dayName,
        status: "absent", // default status
        attendance: null,
        leave: null,
        isCurrentMonth: isCurrentMonth,
      };

      // Move to next day (UTC)
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    // Fill in attendance data
    attendanceData.forEach((record) => {
      if (calendarData[record.date]) {
        calendarData[record.date].status = record.isComplete
          ? "present"
          : "incomplete";
        calendarData[record.date].attendance = record;
      }
    });

    // Fill in leave data
    leaveData.forEach((record) => {
      if (calendarData[record.date]) {
        calendarData[record.date].status = "leave";
        calendarData[record.date].leave = record;
      }
    });

    // Convert calendar data object to array and sort by date
    const calendar = Object.values(calendarData).sort(
      (a, b) => new Date(a.date) - new Date(b.date)
    );

    const monthName = queryDate.toLocaleString("default", { month: "long" });
    const year = queryDate.getUTCFullYear();

    return ResponseHandler.success(
      res,
      calendar,
      `Monthly attendance for ${monthName} ${year}`,
      200
    );
  } catch (error) {
    next(error);
  }
});

module.exports = profileRouter;
