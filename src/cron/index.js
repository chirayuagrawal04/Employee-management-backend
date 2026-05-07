const { scheduleCheckoutReminder, scheduleIndividualCheckoutReminders } = require('./checkoutReminder');
const { scheduleAttendanceReport } = require('./attendanceReport');

/**
 * Initialize all cron jobs
 */
const initializeCronJobs = () => {
  // Schedule the checkout reminder cron job
  scheduleCheckoutReminder();
  
  // Schedule the individual checkout reminder cron job
  scheduleIndividualCheckoutReminders();
  
  // Schedule the monthly attendance report cron job
  scheduleAttendanceReport();
  
  console.log('All cron jobs initialized');
};

module.exports = { initializeCronJobs }; 