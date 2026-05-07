const { formatToIndianDateString, formatToIndianTimeString } = require('../utils/dateFormatter');

module.exports = {
  // Template for the employee who submitted the request
  FORGOT_CHECKOUT_STAFF: ({ name, checkoutTime, reason, remainingRequests }) => {
    const checkoutTimeDate = new Date(checkoutTime);
    const formattedDate = formatToIndianDateString(checkoutTimeDate);
    const formattedTime = formatToIndianTimeString(checkoutTimeDate);
    
    return `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">Forgot Checkout Request Confirmation</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hi ${name},</p>
      <p>We have received your forgot checkout request. Your request is currently under review, and we will notify you once a decision has been made.</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Requested Checkout Date: ${formattedDate}</li>
        <li>Requested Checkout Time: ${formattedTime}</li>
        <li>Reason: ${reason}</li>
      </ul>
      <p>If you need to modify your request or have any questions, please contact the HR department.</p>
      <p>Please note that you can only submit two forgot checkout requests per month. Any additional requests may be marked as half-day leave.</p>
      ${remainingRequests !== undefined ? 
      `<p><strong>Monthly Limit:</strong> You have ${remainingRequests} out of 2 forgot checkout requests remaining for this month.
      ${remainingRequests === 0 ? 'If this request is approved, any further requests this month will be marked as half-day leave.' : ''}</p>` 
      : ''}
      <p>Thank you for your patience.</p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`;
  },

  // Template for HR/manager notification
  FORGOT_CHECKOUT_NOTIFICATION: ({ staffName, staffId, checkoutTime, reason, actualWorkingHours, forgotRequestCount, remainingRequests }) => {
    const checkoutTimeDate = new Date(checkoutTime);
    const formattedDate = formatToIndianDateString(checkoutTimeDate);
    const formattedTime = formatToIndianTimeString(checkoutTimeDate);
    
    return `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">New Forgot Checkout Request</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hello,</p>
      <p>A new forgot checkout request has been submitted that requires your attention.</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Employee: ${staffName} (${staffId})</li>
        <li>Requested Checkout Date: ${formattedDate}</li>
        <li>Requested Checkout Time: ${formattedTime}</li>
        <li>Actual Working Hours: ${actualWorkingHours.toFixed(2)} hours</li>
        <li>Reason: ${reason}</li>
        <li>Requests This Month: ${forgotRequestCount} ${forgotRequestCount > 2 ? '<span style="color: #D84426; font-weight: bold;">(Over Limit)</span>' : ''}</li>
        ${remainingRequests !== undefined ? `<li>Remaining Monthly Requests: <strong>${remainingRequests} of 2</strong></li>` : ''}
      </ul>
      <p>${forgotRequestCount > 2 ? '<strong>Note:</strong> This employee has exceeded the limit of 2 forgot checkout requests per month. Consider marking this as a half-day leave.' : ''}</p>
      ${remainingRequests !== undefined && remainingRequests === 0 ? '<p><strong>Note:</strong> The employee has reached their monthly limit for forgot checkout requests. If approved, this would be their last allowed request for this month.</p>' : ''}
      <p>Please review this request at your earliest convenience.</p>
      <p>
        <a href="https://emergence.mindefy.tech/forgot-checkout-list" 
           style="display: inline-block; background-color: #D84426; color: white; padding: 10px 15px; text-decoration: none; border-radius: 4px; margin-top: 15px;">
          Review Request
        </a>
      </p>
      <p>Or copy this link: <a href="https://emergence.mindefy.tech/forgot-checkout-list" style="color: #332771;">https://emergence.mindefy.tech/forgot-checkout-list</a></p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`;
  }
}; 