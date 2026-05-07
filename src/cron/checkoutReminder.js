const cron = require('node-cron');
const { format, subDays } = require('date-fns');
const Attendance = require('../models/attendance');
const Staff = require('../models/staff');
const EmailService = require('../utils/emailService');
const { EMAIL_TYPES } = require('../constants/constant');

/**
 * Cron job to check for employees who forgot to check out the previous day
 * Runs at 6:00 AM Indian time (00:30 AM UTC)
 * 
 * Cron Format: Second(optional) Minute Hour DayOfMonth Month DayOfWeek
 * '30 0 * * *' - Runs at 00:30 UTC every day
 */
const scheduleCheckoutReminder = () => {
  // Schedule the cron job to run at 6:00 AM Indian time (00:30 AM UTC)
  cron.schedule('30 0 * * *', async () => {
    try {
      console.log('Running checkout reminder cron job');
      
      // Get yesterday's date (start and end)
      const yesterday = subDays(new Date(), 1);
      const yesterdayStart = new Date(yesterday.setHours(0, 0, 0, 0));
      const yesterdayEnd = new Date(yesterday.setHours(23, 59, 59, 999));
      
      // Format date for the email
      const formattedDate = format(yesterday, 'yyyy-MM-dd');
      
      // Find all ongoing attendance sessions from yesterday
      const forgottenCheckouts = await Attendance.find({
        status: 'ongoing',
        'checkIn.time': {
          $gte: yesterdayStart,
          $lte: yesterdayEnd
        }
      }).populate({
        path: 'staff',
        select: 'employeeId personalInfo.firstName personalInfo.lastName personalInfo.email employmentInfo.staffId employmentInfo.department'
      });
      
      if (forgottenCheckouts.length === 0) {
        return;
      }
      
      // Prepare data for email
      const staffList = forgottenCheckouts.map(attendance => ({
        employeeId: attendance.staff.employeeId,
        staffId: attendance.staff.employmentInfo.staffId,
        name: `${attendance.staff.personalInfo.firstName} ${attendance.staff.personalInfo.lastName}`,
        department: attendance.staff.employmentInfo.department,
        checkInTime: attendance.checkIn.time
      }));
      
      // Find all HR and Admin staff to send the email to
      const hrAdminStaff = await Staff.find({})
        .populate({
          path: 'employmentInfo.roles',
          select: 'name',
          model: 'Role'
        })
        .select('personalInfo.email')
        .lean();
      
      // Filter staff with HR or Admin roles
      const recipientStaff = hrAdminStaff.filter(staff => {
        const role = staff.employmentInfo?.roles;
        return role && 
               (role.name === 'HR' || role.name === 'Admin') && 
               staff.personalInfo.email !== 'admin@mindefy.tech';
      });
      
      if (recipientStaff.length === 0) {
        console.log('No HR/Admin staff found to send the email to');
        return;
      }
      
      // Extract email addresses
      const emailRecipients = recipientStaff.map(staff => staff.personalInfo.email);
      
      // Send email notification
      await EmailService.sendEmail({
        to: emailRecipients,
        type: EMAIL_TYPES.FORGOT_CHECKOUT_NOTIFICATION,
        context: {
          staffList,
          date: formattedDate
        }
      });
    } catch (error) {
      console.error('Error in checkout reminder cron job:', error);
    }
  }, {
    scheduled: true,
    timezone: "UTC" // Ensure timezone is UTC
  });
  console.log('Checkout reminder cron job scheduled');
};

/**
 * Cron job to send individual reminders to staff members who forgot to check out
 * Runs at 6:30 AM Indian time (01:00 AM UTC) to give time after the HR notification
 * 
 * Cron Format: Second(optional) Minute Hour DayOfMonth Month DayOfWeek
 * '0 1 * * *' - Runs at 01:00 UTC every day
 */
const scheduleIndividualCheckoutReminders = () => {
  // Schedule the cron job to run at 6:30 AM Indian time (01:00 AM UTC)
  cron.schedule('0 1 * * *', async () => {
    try {      
      // Get yesterday's date (start and end)
      const yesterday = subDays(new Date(), 1);
      const yesterdayStart = new Date(yesterday.setHours(0, 0, 0, 0));
      const yesterdayEnd = new Date(yesterday.setHours(23, 59, 59, 999));
      
      // Format date for the email
      const formattedDate = format(yesterday, 'yyyy-MM-dd');
      
      // Find all ongoing attendance sessions from yesterday
      const forgottenCheckouts = await Attendance.find({
        status: 'ongoing',
        'checkIn.time': {
          $gte: yesterdayStart,
          $lte: yesterdayEnd
        }
      }).populate({
        path: 'staff',
        select: 'employeeId personalInfo.firstName personalInfo.lastName personalInfo.email employmentInfo.staffId employmentInfo.department employmentInfo.reportsTo'
      });
      
      if (forgottenCheckouts.length === 0) {
        return;
      }
      
      // Find all HR staff (excluding admin@mindefy.tech) to CC on the emails
      const hrStaff = await Staff.find({
        'employmentInfo.department': 'HR',
        'personalInfo.email': { $ne: 'admin@mindefy.tech' },
        isActive: true
      }).select('personalInfo.email').lean();
      
      const hrEmails = hrStaff.map(staff => staff.personalInfo.email);
      
      // Send individual emails to each staff member
      for (const attendance of forgottenCheckouts) {
        const staff = attendance.staff;
        if (!staff.personalInfo.email) {
          continue;
        }
        
        // Prepare CC list: HR staff + reporting manager if exists
        const ccList = [...hrEmails];
        
        // Add reporting manager to CC if exists
        if (staff.employmentInfo.reportsTo) {
          const manager = await Staff.findById(staff.employmentInfo.reportsTo)
            .select('personalInfo.email')
            .lean();
            
          if (manager && manager.personalInfo.email) {
            ccList.push(manager.personalInfo.email);
          }
        }
        
        // Remove duplicates
        const uniqueCcList = [...new Set(ccList)];
        
        // Send email to the staff member with HR and manager in CC
        await EmailService.sendEmail({
          to: [staff.personalInfo.email],
          cc: uniqueCcList, // This would require modification to EmailService
          type: EMAIL_TYPES.INDIVIDUAL_CHECKOUT_REMINDER,
          context: {
            name: staff.personalInfo.firstName,
            checkInTime: attendance.checkIn.time,
            checkInDate: formattedDate,
            attendanceId: attendance._id
          }
        });
      }
    } catch (error) {
      console.error('Error in individual checkout reminder cron job:', error);
    }
  }, {
    scheduled: true,
    timezone: "UTC" // Ensure timezone is UTC
  });
  
  console.log('Individual checkout reminder cron job scheduled');
};

module.exports = { scheduleCheckoutReminder, scheduleIndividualCheckoutReminders }; 