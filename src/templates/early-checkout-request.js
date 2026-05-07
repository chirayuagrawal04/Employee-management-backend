const { formatToIndianDateString, formatToIndianTimeString } = require('../utils/dateFormatter');

module.exports = {
  // Template for the employee who submitted the request
  EARLY_CHECKOUT_STAFF: ({ name, checkoutTime, reason, remainingRequests }) => `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">Early Checkout Request Confirmation</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hi ${name},</p>
      <p>We have received your early checkout request. Your request is currently under review, and we will notify you once a decision has been made.</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Requested Checkout Time: ${formatToIndianTimeString(checkoutTime)}</li>
        <li>Requested Date: ${formatToIndianDateString(checkoutTime)}</li>
        <li>Reason: ${reason}</li>
      </ul>
      ${remainingRequests !== undefined ? 
        `<p><strong>Monthly Limit:</strong> You have ${remainingRequests} out of 2 early checkout requests remaining for this month.</p>
        <p>Please note that you are allowed a maximum of 2 approved early checkout requests per month. After that, you will need to contact HR for any additional early checkout requests.</p>` 
        : ''}
      <p>If you need to modify your request or have any questions, please contact the HR department.</p>
      <p>Thank you for your patience.</p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`,

  // Template for HR/manager notification
  EARLY_CHECKOUT_NOTIFICATION: ({ staffName, staffId, checkoutTime, reason, actualWorkingHours, remainingRequests }) => `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">New Early Checkout Request</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hello,</p>
      <p>A new early checkout request has been submitted that requires your attention.</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Employee: ${staffName} (${staffId})</li>
        <li>Requested Checkout Time: ${formatToIndianTimeString(checkoutTime)}</li>
        <li>Requested Date: ${formatToIndianDateString(checkoutTime)}</li>
        <li>Actual Working Hours: ${actualWorkingHours.toFixed(2)} hours</li>
        <li>Reason: ${reason}</li>
        ${remainingRequests !== undefined ? `<li>Remaining Monthly Requests: <strong>${remainingRequests} of 2</strong></li>` : ''}
      </ul>
      <p>Please review this request at your earliest convenience.</p>
      <p>
        <a href="https://emergence.mindefy.tech/early-check-out-list" 
           style="display: inline-block; background-color: #D84426; color: white; padding: 10px 15px; text-decoration: none; border-radius: 4px; margin-top: 15px;">
          Review Request
        </a>
      </p>
      <p>Or copy this link: <a href="https://emergence.mindefy.tech/early-check-out-list" style="color: #332771;">https://emergence.mindefy.tech/early-check-out-list</a></p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`
};
