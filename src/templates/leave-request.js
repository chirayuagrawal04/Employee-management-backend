const { formatToIndianDateString } = require('../utils/dateFormatter');

module.exports = {
  // Template for the employee who submitted the request
  LEAVE_REQUEST: ({ name, fromDate, toDate, reason }) => `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">Leave Request Confirmation</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hi ${name},</p>
      <p>We have received your leave request. Your request is currently under review, and we will notify you once a decision has been made.</p>
      <p><strong>Leave Details:</strong></p>
      <ul>
        <li>From: ${formatToIndianDateString(fromDate)}</li>
        <li>To: ${formatToIndianDateString(toDate)}</li>
        <li>Reason: ${reason}</li>
      </ul>
      <p>If you need to modify your request or have any questions, please contact the HR department.</p>
      <p>Thank you for your patience.</p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`,

  // Template for HR/manager notification
  LEAVE_REQUEST_NOTIFICATION: ({ staffName, staffId, fromDate, toDate, reason, leaveType, leaveDuration }) => `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">New Leave Request</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hello,</p>
      <p>A new leave request has been submitted that requires your attention.</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Employee: ${staffName} (${staffId})</li>
        <li>Leave Type: ${leaveType}</li>
        <li>From: ${formatToIndianDateString(fromDate)}</li>
        <li>To: ${formatToIndianDateString(toDate)}</li>
        <li>Duration: ${leaveDuration} day(s)</li>
        <li>Reason: ${reason}</li>
      </ul>
      <p>Please review this request at your earliest convenience.</p>
      <p>
        <a href="https://emergence.mindefy.tech/leave-approval" 
           style="display: inline-block; background-color: #D84426; color: white; padding: 10px 15px; text-decoration: none; border-radius: 4px; margin-top: 15px;">
          Review Request
        </a>
      </p>
      <p>Or copy this link: <a href="https://emergence.mindefy.tech/leave-approval" style="color: #332771;">https://emergence.mindefy.tech/leave-approval</a></p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`
};
