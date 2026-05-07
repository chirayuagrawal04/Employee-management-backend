const cron = require('node-cron');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const { endOfMonth, startOfMonth, format, subMonths } = require('date-fns');

const Attendance = require('../models/attendance');
const StaffLeave = require('../models/staffLeave');
const Staff = require('../models/staff');
const EmailService = require('../utils/emailService');
const { EMAIL_TYPES } = require('../constants/constant');

/**
 * Format hours into "Xh Ym" format
 * @param {Number} hours - Hours in decimal format
 * @returns {String} - Formatted string like "9h 15m"
 */
function formatHoursToHM(hours) {
  if (!hours || isNaN(hours)) return 'N/A';
  
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  
  if (m === 0) {
    return `${h}h`;
  } else {
    return `${h}h ${m}m`;
  }
}

/**
 * Generates an Excel report with attendance and leave data for the given month
 * @param {Number} month - Month number (1-12)
 * @param {Number} year - Year (e.g., 2023)
 * @returns {Promise<String>} - Path to the generated Excel file
 */
async function generateAttendanceReport(month, year) {
  try {
    // Create workbook and set up worksheets
    const workbook = new ExcelJS.Workbook();
    
    // Set workbook properties
    workbook.creator = 'Mindefy Management System';
    workbook.lastModifiedBy = 'Attendance Cron Job';
    workbook.created = new Date();
    workbook.modified = new Date();
    
    // Get the start and end date for the requested month
    const startDate = startOfMonth(new Date(year, month - 1));
    const endDate = endOfMonth(new Date(year, month - 1));
    
    // Format month name for display
    const monthName = format(startDate, 'MMMM');
    
    // Create directory for reports if it doesn't exist
    const uploadsDir = path.join(__dirname, '../uploads');
    const reportsDir = path.join(uploadsDir, 'reports');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    
    // Create filename using month and year
    const fileName = `Attendance_Report_${monthName}_${year}.xlsx`;
    const filePath = path.join(reportsDir, fileName);
    
    // Fetch all staff
    const staffMembers = await Staff.find({ 
      isActive: true 
    }).populate({
      path: 'employmentInfo.roles',
      select: 'name'
    }).lean();
    
    // Create first worksheet - Summary
    const summarySheet = workbook.addWorksheet('Summary');
    
    // Set summary sheet headers with styles
    summarySheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Position', key: 'position', width: 20 },
      { header: 'Total Days', key: 'totalDays', width: 12 },
      { header: 'Present Days', key: 'presentDays', width: 12 },
      { header: 'Leave Days', key: 'leaveDays', width: 12 },
      { header: 'Total Hours', key: 'totalHours', width: 15 },
      { header: 'Avg. Hours/Day', key: 'avgHours', width: 15 }
    ];
    
    // Style the header row
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    summarySheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '332771' }
    };
    
    // Create second worksheet - Detailed Attendance
    const attendanceSheet = workbook.addWorksheet('Attendance Details');
    
    // Set attendance sheet headers
    attendanceSheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Check-In Time', key: 'checkIn', width: 18 },
      { header: 'Check-Out Time', key: 'checkOut', width: 18 },
      { header: 'Working Hours', key: 'workingHours', width: 15 },
      { header: 'Status', key: 'status', width: 12 }
    ];
    
    // Style the header row
    attendanceSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    attendanceSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '332771' }
    };
    
    // Create third worksheet - Leave Records
    const leaveSheet = workbook.addWorksheet('Leave Records');
    
    // Set leave sheet headers
    leaveSheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Leave Date', key: 'date', width: 12 },
      { header: 'Reason', key: 'reason', width: 35 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Approved By', key: 'approvedBy', width: 20 },
      { header: 'Approved Date', key: 'approvedDate', width: 15 }
    ];
    
    // Style the header row
    leaveSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    leaveSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '332771' }
    };
    
    // Process each staff member
    for (const staff of staffMembers) {
      const staffId = staff._id;
      const fullName = `${staff.personalInfo.firstName} ${staff.personalInfo.lastName}`;
      
      // Get attendance records for this staff in the specified month
      const attendanceRecords = await Attendance.find({
        staff: staffId,
        date: { $gte: startDate, $lte: endDate }
      }).sort({ date: 1 }).lean();
      
      // Get leave records for this staff in the specified month
      const leaveRecords = await StaffLeave.find({
        staff: staffId,
        date: { $gte: startDate, $lte: endDate }
      }).populate('approvedBy', 'personalInfo.firstName personalInfo.lastName')
      .sort({ date: 1 }).lean();
      
      // Calculate summary statistics
      const totalDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
      const presentDays = attendanceRecords.filter(record => record.status === 'completed').length;
      const leaveDays = leaveRecords.filter(record => record.status === 'approved').length;
      
      let totalHours = 0;
      attendanceRecords.forEach(record => {
        if (record.status === 'completed' && record.workHours) {
          totalHours += record.workHours;
        }
      });
      
      const avgHours = presentDays > 0 ? totalHours / presentDays : 0;
      
      // Add row to summary sheet
      summarySheet.addRow({
        employeeId: staff.employeeId,
        name: fullName,
        department: staff.employmentInfo.department,
        position: staff.employmentInfo.position,
        totalDays,
        presentDays,
        leaveDays,
        totalHours: formatHoursToHM(totalHours),
        avgHours: formatHoursToHM(avgHours)
      });
      
      // Add attendance details
      attendanceRecords.forEach(record => {
        attendanceSheet.addRow({
          employeeId: staff.employeeId,
          name: fullName,
          date: format(new Date(record.date), 'yyyy-MM-dd'),
          checkIn: record.checkIn?.time ? format(new Date(record.checkIn.time), 'yyyy-MM-dd HH:mm') : 'N/A',
          checkOut: record.checkOut?.time ? format(new Date(record.checkOut.time), 'yyyy-MM-dd HH:mm') : 'N/A',
          workingHours: record.workHours ? formatHoursToHM(record.workHours) : 'N/A',
          status: record.status === 'completed' ? 'Completed' : 'Ongoing'
        });
      });
      
      // Add leave details
      leaveRecords.forEach(record => {
        leaveSheet.addRow({
          employeeId: staff.employeeId,
          name: fullName,
          date: format(new Date(record.date), 'yyyy-MM-dd'),
          reason: record.reason,
          status: record.status.charAt(0).toUpperCase() + record.status.slice(1), // Capitalize
          approvedBy: record.approvedBy ? 
            `${record.approvedBy.personalInfo.firstName} ${record.approvedBy.personalInfo.lastName}` : 'N/A',
          approvedDate: record.approvedAt ? format(new Date(record.approvedAt), 'yyyy-MM-dd') : 'N/A'
        });
      });
    }
    
    // Apply formatting to data rows in all sheets
    for (let i = 2; i <= summarySheet.rowCount; i++) {
      const row = summarySheet.getRow(i);
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        // Add background color for alternate rows
        if (i % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'F2F2F2' }
          };
        }
      });
    }
    
    for (let i = 2; i <= attendanceSheet.rowCount; i++) {
      const row = attendanceSheet.getRow(i);
      row.eachCell({ includeEmpty: true }, cell => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        // Add background color for alternate rows
        if (i % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'F2F2F2' }
          };
        }
      });
    }
    
    for (let i = 2; i <= leaveSheet.rowCount; i++) {
      const row = leaveSheet.getRow(i);
      row.eachCell({ includeEmpty: true }, cell => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        // Add background color for alternate rows
        if (i % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'F2F2F2' }
          };
        }
      });
    }
    
    // Save the workbook
    await workbook.xlsx.writeFile(filePath);
    console.log(`Attendance report for ${monthName} ${year} generated successfully at ${filePath}`);
    
    return { filePath, fileName };
  } catch (error) {
    console.error('Error generating attendance report:', error);
    throw error;
  }
}

/**
 * Cron job to generate and email monthly attendance reports
 * Runs on the 1st day of each month at 01:00 AM UTC
 * 
 * Cron Format: Second(optional) Minute Hour DayOfMonth Month DayOfWeek
 * '0 1 1 * *' - Runs at 01:00 on the 1st day of each month
 */
const scheduleAttendanceReport = () => {
  // Schedule the cron job to run at 1:00 AM UTC on the 1st day of each month
  cron.schedule('0 1 1 * *', async () => {
    try {
      console.log('Running monthly attendance report generation');
      
      // Get previous month
      const today = new Date();
      const prevMonth = subMonths(today, 1);
      const month = prevMonth.getMonth() + 1; // 1-based month
      const year = prevMonth.getFullYear();
      
      // Generate the report
      const { filePath, fileName } = await generateAttendanceReport(month, year);
      
      // Find all HR staff to send the email to
      const hrStaff = await Staff.find({})
        .populate({
          path: 'employmentInfo.roles',
          select: 'name',
          model: 'Role'
        })
        .select('personalInfo.email')
        .lean();
      
      // Filter staff with HR role
      const hrRecipients = hrStaff.filter(staff => {
        const role = staff.employmentInfo?.roles;
        return role && 
               role.name === 'HR' && 
               staff.personalInfo.email !== 'admin@mindefy.tech';
      });
      
      if (hrRecipients.length === 0) {
        console.log('No HR staff found to send the report to');
        // Delete the file since we won't be sending it
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`Deleted unused report file: ${filePath}`);
        }
        return;
      }
      
      // Extract email addresses
      const emailRecipients = hrRecipients.map(staff => staff.personalInfo.email);
      
      // Send email with attachment
      await EmailService.sendEmail({
        to: emailRecipients,
        type: EMAIL_TYPES.ATTENDANCE_REPORT,
        context: {
          month,
          year,
          attachmentName: fileName
        },
        attachments: [
          {
            filename: fileName,
            path: filePath
          }
        ]
      });
      
      console.log('Monthly attendance report email sent successfully');
      
      // Delete the file after sending
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`Deleted report file after sending: ${filePath}`);
      }
    } catch (error) {
      console.error('Error in attendance report cron job:', error);
    }
  }, {
    scheduled: true,
    timezone: "UTC"
  });
  
  console.log('Monthly attendance report cron job scheduled');
};

module.exports = { 
  scheduleAttendanceReport,
  generateAttendanceReport // Exported for testing or manual generation
}; 