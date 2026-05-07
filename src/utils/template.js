const { EMAIL_TYPES } = require("../constants/constant");
const welcomeEmail = require("../templates/welcome");
const changedPassword = require("../templates/changed-password");
const earlyCheckOutRequest = require("../templates/early-checkout-request");
const earlyCheckOutStatus = require("../templates/early-checkout-status");
const leaveRequest = require("../templates/leave-request");
const leaveRequestStatus = require("../templates/leave-request-status");
const forgotCheckout = require("../templates/forgot-checkout");
const forgotCheckoutRequest = require("../templates/forgot-checkout-request");
const forgotCheckoutStatus = require("../templates/forgot-checkout-status");
const attendanceReport = require("../templates/attendance-report");

class TemplateService {
  static async generateTemplate({ type, context }) {
    switch (type) {
      case EMAIL_TYPES.WELCOME:
        return {
          subject: "Welcome to Our Platform",
          html: welcomeEmail(context),
        };

      case EMAIL_TYPES.PASSWORD_CHANGED:
        return {
          subject: "Password Changed Successfully",
          html: changedPassword(context),
        };

      case EMAIL_TYPES.EARLY_CHECK_OUT_REQUEST:
        // For staff notification
        if (!context.staffName) {
          return {
            subject: "Early Checkout Request Confirmation",
            html: earlyCheckOutRequest.EARLY_CHECKOUT_STAFF(context),
          };
        } 
        // For HR/manager notification
        else {
          return {
            subject: `Early Checkout Request: ${context.staffName}`,
            html: earlyCheckOutRequest.EARLY_CHECKOUT_NOTIFICATION(context),
          };
        }

      case EMAIL_TYPES.EARLY_CHECK_OUT_STATUS:
      case EMAIL_TYPES.EARLY_CHECK_OUT_APPROVED:
      case EMAIL_TYPES.EARLY_CHECK_OUT_REJECTED:
        // Using combined template for both approval and rejection
        const earlyCheckoutStatus = type === EMAIL_TYPES.EARLY_CHECK_OUT_APPROVED || type === EMAIL_TYPES.EARLY_CHECK_OUT_STATUS ? 'Approved' : 'Rejected';
        return {
          subject: `Early Checkout Request ${earlyCheckoutStatus}`,
          html: earlyCheckOutStatus.EARLY_CHECKOUT_STATUS({
            ...context,
            status: earlyCheckoutStatus
          }),
        };

      case EMAIL_TYPES.LEAVE_REQUEST:
        // For staff notification
        if (!context.staffName) {
          return {
            subject: "Leave Request Confirmation",
            html: leaveRequest.LEAVE_REQUEST(context),
          };
        } 
        // For HR/manager notification
        else {
          return {
            subject: `Leave Request: ${context.staffName}`,
            html: leaveRequest.LEAVE_REQUEST_NOTIFICATION(context),
          };
        }

      case EMAIL_TYPES.LEAVE_REQUEST_APPROVED:
      case EMAIL_TYPES.LEAVE_REQUEST_REJECTED:
        // Using combined template for both approval and rejection
        const status = type === EMAIL_TYPES.LEAVE_REQUEST_APPROVED ? 'Approved' : 'Rejected';
        return {
          subject: `Leave Request ${status}`,
          html: leaveRequestStatus.LEAVE_REQUEST_STATUS({
            ...context,
            status
          }),
        };
        
      case EMAIL_TYPES.FORGOT_CHECKOUT_NOTIFICATION:
        return {
          subject: `Employees Who Forgot to Check Out - ${context.date}`,
          html: forgotCheckout.FORGOT_CHECKOUT_NOTIFICATION(context),
        };
        
      case EMAIL_TYPES.FORGOT_CHECKOUT_REQUEST:
        // For staff notification
        if (!context.staffName) {
          return {
            subject: "Forgot Checkout Request Confirmation",
            html: forgotCheckoutRequest.FORGOT_CHECKOUT_STAFF(context),
          };
        } 
        // For HR/manager notification
        else {
          return {
            subject: `Forgot Checkout Request: ${context.staffName}`,
            html: forgotCheckoutRequest.FORGOT_CHECKOUT_NOTIFICATION(context),
          };
        }

      case EMAIL_TYPES.FORGOT_CHECKOUT_APPROVED:
      case EMAIL_TYPES.FORGOT_CHECKOUT_REJECTED:
        // Using combined template for both approval and rejection
        const forgotCheckoutResult = type === EMAIL_TYPES.FORGOT_CHECKOUT_APPROVED ? 'Approved' : 'Rejected';
        return {
          subject: `Forgot Checkout Request ${forgotCheckoutResult}`,
          html: forgotCheckoutStatus.FORGOT_CHECKOUT_STATUS({
            ...context,
            status: forgotCheckoutResult
          }),
        };
        
      case EMAIL_TYPES.ATTENDANCE_REPORT:
        // Get month name
        const monthNames = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthName = monthNames[context.month - 1];
        
        return {
          subject: `Monthly Attendance Report - ${monthName} ${context.year}`,
          html: attendanceReport.ATTENDANCE_REPORT_EMAIL(context),
        };
        
      case EMAIL_TYPES.INDIVIDUAL_CHECKOUT_REMINDER:
        return {
          subject: "Reminder: You Forgot to Check Out Yesterday",
          html: forgotCheckout.INDIVIDUAL_CHECKOUT_REMINDER(context),
        };

      default:
        throw new Error("Invalid email type");
    }
  }
}

module.exports = { generateTemplate: TemplateService.generateTemplate };
