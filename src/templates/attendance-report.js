/**
 * Email template for sending monthly attendance report
 */
const { formatToIndianDateTime } = require('../utils/dateFormatter');

const ATTENDANCE_REPORT_EMAIL = (context) => {
  const { month, year, attachmentName } = context;
  
  // Format the month name
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const monthName = monthNames[month - 1];

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Monthly Attendance Report - ${monthName} ${year}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background-color: #332771;
          color: white;
          padding: 10px 20px;
          text-align: center;
        }
        .content {
          padding: 20px;
          background-color: #f9f9f9;
        }
        .attachment-info {
          background-color: #e9ecef;
          padding: 15px;
          margin: 20px 0;
          border-left: 4px solid #332771;
          border-radius: 3px;
        }
        .footer {
          margin-top: 20px;
          text-align: center;
          font-size: 12px;
          color: #777;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>Monthly Attendance & Leave Report</h2>
        </div>
        <div class="content">
          <p>Dear HR Team,</p>
          
          <p>Please find attached the monthly attendance and leave report for <strong>${monthName} ${year}</strong>.</p>
          
          <p>The report includes:</p>
          <ul>
            <li>Employee attendance records</li>
            <li>Working hours summary</li>
            <li>Leave records</li>
            <li>Early checkout details</li>
          </ul>
          
          <div class="attachment-info">
            <p><strong>Attachment:</strong> ${attachmentName}</p>
            <p><strong>Generated:</strong> ${formatToIndianDateTime(new Date())}</p>
          </div>
          
          <p>If you have any questions or need additional information, please contact the IT department.</p>
          
          <p>Best regards,<br>Mindefy System</p>
        </div>
        <div class="footer">
          <p>This is an automated email from the Mindefy Management System.</p>
          <p>© ${new Date().getFullYear()} Mindefy. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

module.exports = {
  ATTENDANCE_REPORT_EMAIL
}; 