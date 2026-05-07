/**
 * Email template for notifying HR/Admin about employees who forgot to check out
 */

const { formatToIndianTimeString } = require('../utils/dateFormatter');

const FORGOT_CHECKOUT_NOTIFICATION = (context) => {
  const { staffList, date } = context;
  
  // Generate table rows for each staff member
  const staffRows = staffList.map((staff, index) => `
    <tr style="background-color: ${index % 2 === 0 ? '#f2f2f2' : '#ffffff'}">
      <td style="padding: 8px; border: 1px solid #ddd;">${index + 1}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${staff.employeeId || staff.staffId || 'N/A'}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${staff.name}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${staff.department || 'N/A'}</td>
      <td style="padding: 8px; border: 1px solid #ddd;">${formatToIndianTimeString(staff.checkInTime)}</td>
    </tr>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Employees Who Forgot to Check Out</title>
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
        table {
          border-collapse: collapse;
          width: 100%;
          margin-top: 20px;
        }
        th {
          background-color: #332771;
          color: white;
          font-weight: bold;
          text-align: left;
          padding: 8px;
          border: 1px solid #ddd;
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
          <h2>Employees Who Forgot to Check Out</h2>
        </div>
        <div class="content">
          <p>The following employees forgot to check out on ${date}. Their attendance sessions are still running:</p>
          
          ${staffList.length > 0 ? `
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Employee ID</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Check-In Time</th>
                </tr>
              </thead>
              <tbody>
                ${staffRows}
              </tbody>
            </table>
          ` : '<p>No employees forgot to check out.</p>'}
          
          <p>Please follow up with these employees to ensure they check out appropriately.</p>
        </div>
        <div class="footer">
          <p>This is an automated message from the Mindefy Management System.</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

/**
 * Email template for notifying individual staff members who forgot to check out
 */
const INDIVIDUAL_CHECKOUT_REMINDER = (context) => {
  const { name, checkInTime, checkInDate, attendanceId } = context;
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Forgot Checkout Reminder</title>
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
        .action-button {
          display: inline-block;
          background-color: #D84426;
          color: white;
          padding: 10px 15px;
          text-decoration: none;
          border-radius: 4px;
          margin-top: 15px;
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
          <h2>Checkout Reminder</h2>
        </div>
        <div class="content">
          <p>Hi ${name},</p>
          <p>Our records show that you did not check out yesterday. Your attendance session is still running.</p>
          
          <p><strong>Attendance Details:</strong></p>
          <ul>
            <li>Check-In Date: ${checkInDate}</li>
            <li>Check-In Time: ${formatToIndianTimeString(checkInTime)}</li>
          </ul>
          
          <p>Please submit a forgot checkout request to update your attendance record.</p>
          
          <p>
            <a href="https://emergence.mindefy.tech/request-forgot-check-out" class="action-button">
              Submit Forgot Checkout Request
            </a>
          </p>
          
          <p>If you have any questions, please contact the HR department.</p>
          <p>Thank you for your cooperation.</p>
        </div>
        <div class="footer">
          <p>This is an automated message from the Mindefy Management System.</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

module.exports = {
  FORGOT_CHECKOUT_NOTIFICATION,
  INDIVIDUAL_CHECKOUT_REMINDER
}; 