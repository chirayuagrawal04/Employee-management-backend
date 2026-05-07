const express = require("express");
const { validationResult } = require("express-validator");
const authMiddleware = require("../middleware/auth.middleware");
const adminMiddleware = require("../middleware/admin.middleware");
const {
  attendanceValidationRules,
  validateEarlyCheckout,
  validateEarlyCheckoutApproval,
  validateForgotCheckout,
  validateForgotCheckoutApproval,
} = require("../middleware/attendance.middleware");

const ResponseHandler = require("../utils/response.handler");
const { formatToIndianDateString } = require("../utils/dateFormatter");

const Attendance = require("../models/attendance");
const Staff = require("../models/staff");
const EarlyCheckoutRequest = require("../models/earlyCheckout");
const ForgotCheckoutRequest = require("../models/forgotCheckout");
const Role = require("../models/role");
const EmailService = require("../utils/emailService");
const { EMAIL_TYPES } = require("../constants/constant");

const attendanceRouter = express.Router();

/**
 * @route POST /api/v1/attendance/check-in
 * @description It will store the check-in data on database
 * @access All
 */
attendanceRouter.post(
  "/check-in",
  authMiddleware,
  attendanceValidationRules,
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

      const { latitude, longitude, address } = req.body;
      const staffId = req.staff._id;
      const ipAddress = req.ip || req.connection.remoteAddress;

      // Check for existing check-in
      const existingAttendance = await Attendance.findOne({
        staff: staffId,
        status: "ongoing",
        date: {
          $gte: new Date().setHours(0, 0, 0, 0),
          $lt: new Date().setHours(23, 59, 59, 999),
        },
      });

      if (existingAttendance) {
        return ResponseHandler.error(res, "Already checked in for today", 400);
      }

      // Create attendance record
      const attendance = await Attendance.create({
        staff: staffId,
        checkIn: {
          time: new Date(),
          location: {
            coordinates: [longitude, latitude],
            address,
          },
          ipAddress,
        },
        date: new Date(),
      });

      let response = attendance.toObject();

      delete response?.createdAt;
      delete response?.date;
      delete response?.staff;
      delete response?.updatedAt;
      delete response?.__v;

      return ResponseHandler.success(res, response, "Check-in successful", 201);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/attendance/check-out
 * @description It will store the check-out and work hours data on database
 * @access All
 */
attendanceRouter.patch(
  "/check-out",
  authMiddleware,
  attendanceValidationRules,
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

      const { latitude, longitude, address } = req.body;
      const staffId = req.staff._id;
      const workingHours = req.staff?.workingHours ?? 9;
      const ipAddress = req.ip || req.connection.remoteAddress;

      //checking on going check-in
      const attendance = await Attendance.findOne({
        staff: staffId,
        status: "ongoing",
      });

      if (!attendance) {
        return ResponseHandler.error(res, "No active check-in found", 400);
      }

      // Validate workingHours requirement
      const checkOutTime = new Date();
      const hoursDifference =
        (checkOutTime - attendance.checkIn.time) / (1000 * 60 * 60);

      if (hoursDifference < workingHours) {
        const remainingHours = Math.floor(workingHours - hoursDifference);
        const remainingMinutes = Math.round(
          ((workingHours - hoursDifference) % 1) * 60
        );

        let timeMessage = `Cannot check out before completing ${workingHours} hours.`;

        if (remainingHours > 0) {
          timeMessage += `${remainingHours} hour${
            remainingHours > 1 ? "s" : ""
          } `;
        }
        if (remainingMinutes > 0) {
          timeMessage += `${remainingMinutes} minute${
            remainingMinutes > 1 ? "s" : ""
          }`;
        }

        return ResponseHandler.error(res, timeMessage, 400);
      }

      try {
        // Update attendance document using findByIdAndUpdate to ensure it gets updated
        const updatedAttendance = await Attendance.findByIdAndUpdate(
          attendance._id,
          {
            $set: {
              "checkOut.time": checkOutTime,
              "checkOut.location.coordinates": [longitude, latitude],
              "checkOut.location.address": address,
              "checkOut.ipAddress": ipAddress,
              status: "completed",
              workHours: hoursDifference,
            },
          },
          { new: true, runValidators: true }
        );

        // Double-check that the update was successful
        if (!updatedAttendance) {
          return ResponseHandler.error(
            res,
            "Failed to update attendance record",
            500
          );
        }

        return ResponseHandler.success(
          res,
          updatedAttendance,
          "Check-out successful",
          200
        );
      } catch (saveError) {
        return ResponseHandler.error(res, "Failed to save attendance", 500);
      }
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/v1/attendance/early-checkout/request
 * @description It will use to store the early check-out request
 * @access All
 */
attendanceRouter.post(
  "/early-checkout/request",
  authMiddleware,
  validateEarlyCheckout,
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

      const staffId = req.staff._id;
      const { reason, checkoutTime } = req.body;

      // Get staff details to find approver
      const staff = await Staff.findById(staffId)
        .populate("employmentInfo.reportsTo")
        .populate("employmentInfo.roles");

      // Check if the user has already made 2 approved early checkout requests in the current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);

      const approvedRequestsCount = await EarlyCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: {
          $gte: firstDayOfMonth,
          $lte: lastDayOfMonth
        }
      });

      if (approvedRequestsCount >= 2) {
        return ResponseHandler.error(
          res,
          "Your monthly limit for early checkout requests has been exhausted. Please contact HR for assistance.",
          400
        );
      }

      let managers = null;
      if (!staff.employmentInfo.reportsTo) {
        // Find HR/Admin users if no direct manager
        managers = await Staff.find({
          "employmentInfo.roles": {
            $in: [
              "67a19ce5fefb9bc50e5fe3e2", // HR role ID
              "67a19d4dfefb9bc50e5fe3e8", // Admin role ID
            ],
          },
        }).populate("employmentInfo.roles");
      }

      // Find active attendance
      const attendance = await Attendance.findOne({
        staff: staffId,
        status: "ongoing",
      });

      if (!attendance) {
        return ResponseHandler.error(res, "No active attendance found", 400);
      }

      // Calculate working hours
      const convertedCheckoutTime = new Date(checkoutTime);
      const actualWorkingHours =
        (convertedCheckoutTime - attendance.checkIn.time) / (1000 * 60 * 60);

      // Create early checkout request
      const request = await EarlyCheckoutRequest.create({
        staff: staffId,
        approver: staff.employmentInfo?.reportsTo
          ? staff.employmentInfo?.reportsTo?._id
          : managers?.[0]?._id,
        attendanceId: attendance._id,
        requestedCheckoutTime: checkoutTime,
        actualWorkingHours,
        reason,
      });

      // Populate request with staff and approver details
      await request.populate([
        {
          path: "staff",
          select: "personalInfo.firstName personalInfo.lastName employeeId",
        },
        {
          path: "approver",
          select: "personalInfo.firstName personalInfo.lastName personalInfo.email",
        },
      ]);

      // Send confirmation email to the staff member
      await EmailService.sendEmail({
        to: [staff.personalInfo.email],
        type: EMAIL_TYPES.EARLY_CHECK_OUT_REQUEST,
        context: {
          name: staff.personalInfo.firstName,
          checkoutTime,
          reason,
          remainingRequests: 2 - approvedRequestsCount
        },
      });

      // Prepare recipient list (HR + Manager)
      const notificationRecipients = [];
      
      // Add HR team members to recipients
      const hrMembers = await Staff.find({
        'employmentInfo.department': 'HR',
        'personalInfo.email': { $ne: 'admin@mindefy.tech' },
        isActive: true
      }).select('personalInfo.email').lean();
      
      hrMembers.forEach(hr => {
        notificationRecipients.push(hr.personalInfo.email);
      });
      
      // Add reporting manager to recipients if exists
      if (staff.employmentInfo.reportsTo) {
        notificationRecipients.push(staff.employmentInfo.reportsTo.personalInfo.email);
      }

      // Remove duplicates from the notification list
      const uniqueRecipients = [...new Set(notificationRecipients)];
      
      // Only send notification if there are recipients
      if (uniqueRecipients.length > 0) {
        // Send notification to HR and manager
        await EmailService.sendEmail({
          to: uniqueRecipients,
          type: EMAIL_TYPES.EARLY_CHECK_OUT_REQUEST,
          context: {
            staffName: `${staff.personalInfo.firstName} ${staff.personalInfo.lastName}`,
            staffId: staff.employeeId,
            checkoutTime,
            reason,
            actualWorkingHours,
            // Add count of remaining requests for the month
            remainingRequests: 2 - approvedRequestsCount
          },
        });
      }

      return ResponseHandler.success(
        res,
        request,
        "Early checkout request submitted successfully",
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/attendance/early-checkout/respond/:requestId
 * @description It will use to response to the early check-out request
 * @access Only assign Manager
 */
attendanceRouter.patch(
  "/early-checkout/respond/:requestId",
  authMiddleware,
  validateEarlyCheckoutApproval,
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

      const { requestId } = req.params;
      const { status, comment } = req.body;

      const query = {
        _id: requestId,
        status: "pending",
      };

      // Fix the role condition check
      const isAdminOrHR =
        req.staff?.employmentInfo?.roles?.name === "HR" ||
        req.staff?.employmentInfo?.roles?.name === "Admin";

      // // Apply status filter only for non-Admin/HR users
      // if (!isAdminOrHR) {
      //   query.status = status;
      // }

      // If not admin or HR, filter by role
      if (!isAdminOrHR && req.staff?.employmentInfo?.roles?._id) {
        query.approver = req.staff._id;
      }

      // const request = await EarlyCheckoutRequest.findOne({
      //   _id: requestId,
      //   approver: approverId,
      //   status: "pending",
      // });

      const request = await EarlyCheckoutRequest.findOne(query);

      if (!request) {
        return ResponseHandler.error(
          res,
          "Request not found or already processed",
          404
        );
      }

      // Update request status
      request.status = status;
      request.approverComment = comment;
      request.approvedAt = new Date();

      // If approved, update attendance
      if (status === "approved") {
        const attendance = await Attendance.findById(request.attendanceId);
        if (attendance && attendance.status === "ongoing") {
          attendance.checkOut = {
            time: request.requestedCheckoutTime,
            // earlyCheckoutApproved: true,
            // earlyCheckoutRequest: request._id,
          };
          attendance.status = "completed";
          attendance.workHours = request.actualWorkingHours;
          await attendance.save();
        }
      }

      await request.save();

      // Get staff details for email notification
      const staffDetails = await Staff.findById(request.staff)
        .select('personalInfo.firstName personalInfo.lastName personalInfo.email')
        .lean();

      if (staffDetails && staffDetails.personalInfo && staffDetails.personalInfo.email) {
        // Determine email type based on approval status
        const emailType = status === 'approved' 
          ? EMAIL_TYPES.EARLY_CHECK_OUT_APPROVED 
          : EMAIL_TYPES.EARLY_CHECK_OUT_REJECTED;
        
        // Send notification email to the staff member
        await EmailService.sendEmail({
          to: [staffDetails.personalInfo.email],
          type: emailType,
          context: {
            name: staffDetails.personalInfo.firstName,
            checkoutTime: request.requestedCheckoutTime,
            reason: request.reason,
            actualWorkingHours: request.actualWorkingHours,
            status: status
          },
        });
      }

      return ResponseHandler.success(
        res,
        request,
        `Early checkout request ${status}`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/early-checkout/pending-requests
 * @description It will use to get the early check-out pending request
 * @access All
 */
attendanceRouter.get(
  "/early-checkout/pending-requests",
  authMiddleware,
  async (req, res) => {
    try {
      const approverId = req.staff._id;

      //checking role for admin and HR
      const roleDocs = await Role.find({
        _id: { $in: req.staff.employmentInfo.roles },
      });
      const roleNames = roleDocs.map((role) => role.name);

      //creating filter on roles
      const filter =
        roleNames.includes("Admin") || roleNames.includes("HR")
          ? { status: "pending" } // HR, Admin can see all pending requests
          : { approver: approverId, status: "pending" };

      const requests = await EarlyCheckoutRequest.find(filter)
        .populate("staff", "personalInfo.firstName personalInfo.lastName")
        .sort({ createdAt: -1 });

      return ResponseHandler.success(
        res,
        requests,
        `Pending request fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/early-checkout/my-requests
 * @description It will use to get the early check-out request raised
 * @access All
 */
attendanceRouter.get(
  "/early-checkout/my-requests",
  authMiddleware,
  async (req, res) => {
    try {
      const staffId = req.staff._id;

      const requests = await EarlyCheckoutRequest.find({
        staff: staffId,
      })
        .populate("approver", "personalInfo.firstName personalInfo.lastName")
        .sort({ createdAt: -1 });

      // Count approved requests for the current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);

      const approvedRequestsCount = await EarlyCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: {
          $gte: firstDayOfMonth,
          $lte: lastDayOfMonth
        }
      });

      // Include information about remaining requests for the month
      const response = {
        requests,
        meta: {
          requestsThisMonth: approvedRequestsCount,
          allowedRequests: 2,
          remainingRequests: Math.max(0, 2 - approvedRequestsCount)
        }
      };

      return ResponseHandler.success(
        res,
        response,
        `Early checkout requests fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/early-checkout/remaining-requests
 * @description Get the number of remaining early checkout requests for the current month
 * @access All authenticated users
 */
attendanceRouter.get(
  "/early-checkout/remaining-requests",
  authMiddleware,
  async (req, res, next) => {
    try {
      const staffId = req.staff._id;
      
      // Count approved requests for the current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);

      const approvedRequestsCount = await EarlyCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: {
          $gte: firstDayOfMonth,
          $lte: lastDayOfMonth
        }
      });

      const response = {
        requestsThisMonth: approvedRequestsCount,
        allowedRequests: 2,
        remainingRequests: Math.max(0, 2 - approvedRequestsCount)
      };

      return ResponseHandler.success(
        res,
        response,
        `Remaining early checkout requests fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

// GET endpoint to retrieve current ongoing session for a staff member
attendanceRouter.get(
  "/currentSession",
  authMiddleware,
  async (req, res, next) => {
    try {
      const staffId = req.staff?._id;

      // Find the most recent ongoing attendance for this staff
      const currentAttendance = await Attendance.findOne({
        staff: staffId,
        status: "ongoing",
      }).sort({ "checkIn.time": -1 });

      if (!currentAttendance) {
        return ResponseHandler.error(
          res,
          "No ongoing attendance session found for this user",
          404
        );
      }

      const response = currentAttendance.toObject();

      delete response?.createdAt;
      delete response?.date;
      delete response?.staff;
      delete response?.updatedAt;
      delete response?.__v;

      return ResponseHandler.success(
        res,
        response,
        `current check-in session fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/date/:date?
 * @description Get attendance details for a specific date, default to today if no date provided
 * @access All
 */
attendanceRouter.get(
  "/list/:date?",
  authMiddleware,
  adminMiddleware,
  async (req, res, next) => {
    try {
      let queryDate;

      if (req.params.date) {
        // If date is provided in params, use it
        queryDate = new Date(req.params.date);

        // Check if the date is valid
        if (isNaN(queryDate.getTime())) {
          return ResponseHandler.error(
            res,
            "Invalid date format. Please use YYYY-MM-DD format",
            400
          );
        }
      } else {
        // Default to today's date
        queryDate = new Date();
      }

      // Set the date range for the entire day
      const startOfDay = new Date(queryDate);
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date(queryDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Pagination parameters
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      // Count total records for the date range
      const totalRecords = await Attendance.countDocuments({
        date: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      // Find attendance records for the date with pagination
      const attendanceRecords = await Attendance.find({
        date: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      })
        .populate({
          path: "staff",
          select:
            "personalInfo.firstName personalInfo.lastName employmentInfo.position",
        })
        .skip(skip)
        .limit(limit)
        .sort({ "checkIn.time": -1 });

      // Format the response
      const formattedRecords = attendanceRecords.map((record) => {
        const formattedRecord = {
          _id: record._id,
          staffId: record.staff._id,
          staffName: `${record.staff.personalInfo.firstName} ${record.staff.personalInfo.lastName}`,
          position: record.staff.employmentInfo.position,
          checkInTime: record.checkIn.time,
          checkOutTime: record.checkOut ? record.checkOut.time : null,
          status: record.status,
          workHours: record.workHours,
          date: record.date,
        };

        return formattedRecord;
      });

      // Pagination metadata
      const pagination = {
        totalRecords,
        totalPages: Math.ceil(totalRecords / limit),
        currentPage: page,
        limit,
      };

      return ResponseHandler.success(
        res,
        { records: formattedRecords, pagination },
        `Attendance records for ${formatToIndianDateString(queryDate)}`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/available-staff
 * @description Get list of staff members currently available (checked in)
 * @access All
 */
attendanceRouter.get(
  "/available-staff",
  authMiddleware,
  async (req, res, next) => {
    try {
      // Get today's date
      const today = new Date();
      const startOfDay = new Date(today);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(today);
      endOfDay.setHours(23, 59, 59, 999);
      
      // Pagination parameters
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;
      
      // Find all staff members who are currently checked in (status: "ongoing")
      const totalRecords = await Attendance.countDocuments({
        date: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
        status: "ongoing"
      });
      
      const availableStaff = await Attendance.find({
        date: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
        status: "ongoing"
      })
        .populate({
          path: "staff",
          select: "personalInfo.firstName personalInfo.lastName employmentInfo.position employmentInfo.department"
        })
        .skip(skip)
        .limit(limit)
        .sort({ "checkIn.time": -1 });
      
      // Format the response with only necessary information
      const formattedStaff = availableStaff.map(record => ({
        name: `${record.staff.personalInfo.firstName} ${record.staff.personalInfo.lastName}`,
        position: record.staff.employmentInfo.position,
        department: record.staff.employmentInfo.department,
        status: "Available"
      }));
      
      // Pagination metadata
      const pagination = {
        totalRecords,
        totalPages: Math.ceil(totalRecords / limit),
        currentPage: page,
        limit,
      };
      
      return ResponseHandler.success(
        res,
        { staff: formattedStaff, pagination },
        "Available staff members retrieved successfully",
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/v1/attendance/forgot-checkout/request
 * @description Allows staff to request a retroactive checkout for a day they forgot to check out
 * @access All authenticated users
 */
attendanceRouter.post(
  "/forgot-checkout/request",
  authMiddleware,
  validateForgotCheckout,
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

      const staffId = req.staff._id;
      const { checkoutTime, reason } = req.body;
      const requestedCheckoutTime = new Date(checkoutTime);
      
      // Extract date from the checkout time
      const checkoutDate = new Date(requestedCheckoutTime);
      checkoutDate.setHours(0, 0, 0, 0); // Set to beginning of the day
      
      // Find corresponding attendance record
      let attendance;
      
      // First, check for ongoing attendance
      attendance = await Attendance.findOne({
        staff: staffId,
        status: "ongoing"
      });
      
      // If no ongoing attendance found, look for completed attendance on the same day
      if (!attendance) {
        const startOfDay = new Date(checkoutDate);
        const endOfDay = new Date(checkoutDate);
        endOfDay.setHours(23, 59, 59, 999);
        
        attendance = await Attendance.findOne({
          staff: staffId,
          date: {
            $gte: startOfDay,
            $lte: endOfDay,
          },
          status: "completed"
        });
      }
      
      if (!attendance) {
        return ResponseHandler.error(
          res,
          `No attendance record found for the date ${checkoutDate.toISOString().split('T')[0]}`,
          404
        );
      }
      
      // Validate that the requested checkout time is after check-in
      if (requestedCheckoutTime < attendance.checkIn.time) {
        return ResponseHandler.error(
          res,
          "Requested checkout time cannot be earlier than check-in time",
          400
        );
      }

      // Calculate working hours
      const actualWorkingHours =
        (requestedCheckoutTime - attendance.checkIn.time) / (1000 * 60 * 60);

      // Get staff details to find approver
      const staff = await Staff.findById(staffId)
        .populate("employmentInfo.reportsTo")
        .populate("employmentInfo.roles");

      let managers = null;
      if (!staff.employmentInfo.reportsTo) {
        // Find HR/Admin users if no direct manager
        managers = await Staff.find({
          "employmentInfo.roles": {
            $in: [
              "67a19ce5fefb9bc50e5fe3e2", // HR role ID
              "67a19d4dfefb9bc50e5fe3e8", // Admin role ID
            ],
          },
        }).populate("employmentInfo.roles");
      }

      // Check how many forgot checkout requests this staff has made in the current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const forgotCheckoutRequests = await ForgotCheckoutRequest.countDocuments({
        staff: staffId,
        createdAt: { $gte: firstDayOfMonth },
      });

      // Check how many forgot checkout requests have been approved this month
      const approvedRequestsCount = await ForgotCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: { $gte: firstDayOfMonth },
      });

      // Check if the user already has 2 approved requests this month
      if (approvedRequestsCount >= 2) {
        return ResponseHandler.error(
          res,
          "You have exhausted your monthly limit of 2 forgot checkout requests. Please contact HR for assistance.",
          400
        );
      }

      // Create forgot checkout request
      const request = await ForgotCheckoutRequest.create({
        staff: staffId,
        approver: staff.employmentInfo?.reportsTo
          ? staff.employmentInfo?.reportsTo?._id
          : managers?.[0]?._id,
        attendanceId: attendance._id,
        requestedCheckoutTime: checkoutTime,
        actualWorkingHours,
        reason,
        markAsHalfDay: forgotCheckoutRequests >= 2, // Mark as half-day if more than 2 requests
      });

      // Populate request with staff and approver details
      await request.populate([
        {
          path: "staff",
          select: "personalInfo.firstName personalInfo.lastName employeeId",
        },
        {
          path: "approver",
          select: "personalInfo.firstName personalInfo.lastName personalInfo.email",
        },
      ]);

      // Send confirmation email to the staff member
      await EmailService.sendEmail({
        to: [staff.personalInfo.email],
        type: EMAIL_TYPES.FORGOT_CHECKOUT_REQUEST,
        context: {
          name: staff.personalInfo.firstName,
          checkoutTime,
          reason,
          remainingRequests: Math.max(0, 2 - approvedRequestsCount)
        },
      });

      // Prepare recipient list (HR + Manager)
      const notificationRecipients = [];
      
      // Add HR team members to recipients
      const hrMembers = await Staff.find({
        'employmentInfo.department': 'HR',
        'personalInfo.email': { $ne: 'admin@mindefy.tech' },
        isActive: true
      }).select('personalInfo.email').lean();
      
      hrMembers.forEach(hr => {
        notificationRecipients.push(hr.personalInfo.email);
      });
      
      // Add reporting manager to recipients if exists
      if (staff.employmentInfo.reportsTo) {
        notificationRecipients.push(staff.employmentInfo.reportsTo.personalInfo.email);
      }

      // Remove duplicates from the notification list
      const uniqueRecipients = [...new Set(notificationRecipients)];
      
      // Only send notification if there are recipients
      if (uniqueRecipients.length > 0) {
        // Send notification to HR and manager
        await EmailService.sendEmail({
          to: uniqueRecipients,
          type: EMAIL_TYPES.FORGOT_CHECKOUT_REQUEST,
          context: {
            staffName: `${staff.personalInfo.firstName} ${staff.personalInfo.lastName}`,
            staffId: staff.employeeId,
            checkoutTime,
            reason,
            actualWorkingHours,
            forgotRequestCount: forgotCheckoutRequests + 1, // Include current request
            remainingRequests: Math.max(0, 2 - approvedRequestsCount)
          },
        });
      }

      return ResponseHandler.success(
        res,
        request,
        "Forgot checkout request submitted successfully",
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PATCH /api/v1/attendance/forgot-checkout/respond/:requestId
 * @description It allows approvers to respond to forgot checkout requests
 * @access Only assigned Manager or HR/Admin
 */
attendanceRouter.patch(
  "/forgot-checkout/respond/:requestId",
  authMiddleware,
  validateForgotCheckoutApproval,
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

      const { requestId } = req.params;
      const { status, comment, markAsHalfDay } = req.body;

      const query = {
        _id: requestId,
        status: "pending",
      };

      // Check for admin or HR role
      const isAdminOrHR =
        req.staff?.employmentInfo?.roles?.name === "HR" ||
        req.staff?.employmentInfo?.roles?.name === "Admin";

      // If not admin or HR, filter by assigned approver
      if (!isAdminOrHR && req.staff?.employmentInfo?.roles?._id) {
        query.approver = req.staff._id;
      }

      const request = await ForgotCheckoutRequest.findOne(query);

      if (!request) {
        return ResponseHandler.error(
          res,
          "Request not found or already processed",
          404
        );
      }

      // Update request status
      request.status = status;
      request.approverComment = comment;
      request.approvedAt = new Date();
      
      // Update half-day flag if provided
      if (markAsHalfDay !== undefined) {
        request.markAsHalfDay = markAsHalfDay;
      }

      // If approved, update attendance
      if (status === "approved") {
        const attendance = await Attendance.findById(request.attendanceId);
        
        if (!attendance) {
          return ResponseHandler.error(
            res,
            "Associated attendance record not found",
            404
          );
        }
        
        if (attendance.status === "ongoing") {
          // Scenario 1: Handle ongoing attendance (forgot to check out)
          attendance.checkOut = {
            time: request.requestedCheckoutTime
          };
          attendance.status = "completed";
          attendance.workHours = request.actualWorkingHours;
        } else if (attendance.status === "completed") {
          // Scenario 2: Handle already completed attendance (update checkout time)
          attendance.checkOut.time = request.requestedCheckoutTime;
          attendance.workHours = request.actualWorkingHours;
        }
        
        await attendance.save();

        // If marked as half-day, create a half-day leave entry
        if (request.markAsHalfDay) {
          const StaffLeave = require('../models/staffLeave');
          
          // Check if there's already a leave entry for this date
          const leaveDate = new Date(attendance.date);
          const startOfDay = new Date(leaveDate.setHours(0, 0, 0, 0));
          const endOfDay = new Date(leaveDate.setHours(23, 59, 59, 999));
          
          const existingLeave = await StaffLeave.findOne({
            staff: request.staff,
            date: {
              $gte: startOfDay,
              $lte: endOfDay,
            },
          });
          
          if (!existingLeave) {
            // Create a new half-day leave entry
            await StaffLeave.create({
              staff: request.staff,
              date: attendance.date,
              type: 'half-day',
              reason: 'Retroactive checkout request (exceeded monthly limit)',
              status: 'approved',
              approvedBy: req.staff._id,
              approvedAt: new Date()
            });
          }
        }
      }

      await request.save();

      // Get staff details for email notification
      const staffDetails = await Staff.findById(request.staff)
        .select('personalInfo.firstName personalInfo.lastName personalInfo.email')
        .lean();

      if (staffDetails && staffDetails.personalInfo && staffDetails.personalInfo.email) {
        // Count approved requests (including this one if it was just approved)
        const today = new Date();
        const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        
        let approvedRequestsCount = await ForgotCheckoutRequest.countDocuments({
          staff: request.staff,
          status: "approved",
          createdAt: { $gte: firstDayOfMonth },
          _id: { $ne: request._id } // Exclude current request
        });
        
        // If this request was just approved, increment the count
        if (status === 'approved') {
          approvedRequestsCount += 1;
        }
        
        // Get admin users for CC (excluding admin@mindefy.tech)
        const adminUsers = await Staff.find({
          isActive: true,
          'personalInfo.email': { $ne: 'admin@mindefy.tech' },
        })
        .populate({
          path: 'employmentInfo.roles',
          select: 'name'
        })
        .select('personalInfo.email')
        .lean();
        
        // Filter only staff with Admin role
        const adminStaff = adminUsers.filter(staff => 
          staff.employmentInfo?.roles?.name === 'Admin'
        );
        
        // Prepare CC list with admin emails
        const ccEmails = adminStaff.map(admin => admin.personalInfo.email);
        
        // Determine email type based on approval status
        const emailType = status === 'approved' 
          ? EMAIL_TYPES.FORGOT_CHECKOUT_APPROVED 
          : EMAIL_TYPES.FORGOT_CHECKOUT_REJECTED;
        
        // Send notification email to the staff member with admins in CC
        await EmailService.sendEmail({
          to: [staffDetails.personalInfo.email],
          cc: ccEmails,
          type: emailType,
          context: {
            name: staffDetails.personalInfo.firstName,
            checkoutTime: request.requestedCheckoutTime,
            reason: request.reason,
            actualWorkingHours: request.actualWorkingHours,
            status: status,
            markAsHalfDay: request.markAsHalfDay,
            approvedRequestsThisMonth: approvedRequestsCount,
            remainingRequests: Math.max(0, 2 - approvedRequestsCount)
          },
        });
      }

      return ResponseHandler.success(
        res,
        request,
        `Forgot checkout request ${status}`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/forgot-checkout/pending-requests
 * @description Get all pending forgot checkout requests for approval
 * @access Only assigned Manager or HR/Admin
 */
attendanceRouter.get(
  "/forgot-checkout/pending-requests",
  authMiddleware,
  async (req, res, next) => {
    try {
      const approverId = req.staff._id;

      //checking role for admin and HR
      const roleDocs = await Role.find({
        _id: { $in: req.staff.employmentInfo.roles },
      });
      const roleNames = roleDocs.map((role) => role.name);

      //creating filter on roles
      const filter =
        roleNames.includes("Admin") || roleNames.includes("HR")
          ? { status: "pending" } // HR, Admin can see all pending requests
          : { approver: approverId, status: "pending" };

      const requests = await ForgotCheckoutRequest.find(filter)
        .populate("staff", "personalInfo.firstName personalInfo.lastName employeeId")
        .sort({ createdAt: -1 });

      return ResponseHandler.success(
        res,
        requests,
        `Pending forgot checkout requests fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/forgot-checkout/my-requests
 * @description Get all forgot checkout requests made by the current user
 * @access All authenticated users
 */
attendanceRouter.get(
  "/forgot-checkout/my-requests",
  authMiddleware,
  async (req, res, next) => {
    try {
      const staffId = req.staff._id;

      const requests = await ForgotCheckoutRequest.find({
        staff: staffId,
      })
        .populate("approver", "personalInfo.firstName personalInfo.lastName")
        .sort({ createdAt: -1 });

      // Count approved requests made in current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      
      const approvedRequestsThisMonth = await ForgotCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: { $gte: firstDayOfMonth }
      });

      // Include information about remaining requests for the month
      const response = {
        requests,
        meta: {
          approvedRequestsThisMonth,
          allowedRequests: 2,
          remainingRequests: Math.max(0, 2 - approvedRequestsThisMonth)
        }
      };

      return ResponseHandler.success(
        res,
        response,
        `Forgot checkout requests fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/attendance/forgot-checkout/remaining-requests
 * @description Get the number of remaining forgot checkout requests for the current month
 * @access All authenticated users
 */
attendanceRouter.get(
  "/forgot-checkout/remaining-requests",
  authMiddleware,
  async (req, res, next) => {
    try {
      const staffId = req.staff._id;
      
      // Count approved requests for the current month
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);

      const approvedRequestsCount = await ForgotCheckoutRequest.countDocuments({
        staff: staffId,
        status: "approved",
        createdAt: {
          $gte: firstDayOfMonth,
          $lte: lastDayOfMonth
        }
      });

      const response = {
        approvedRequestsThisMonth: approvedRequestsCount,
        allowedRequests: 2,
        remainingRequests: Math.max(0, 2 - approvedRequestsCount)
      };

      return ResponseHandler.success(
        res,
        response,
        `Remaining forgot checkout requests fetched successfully`,
        200
      );
    } catch (error) {
      next(error);
    }
  }
);

module.exports = attendanceRouter;
