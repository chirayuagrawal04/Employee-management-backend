const { formatToIndianDateString, formatToIndianTimeString } = require('../utils/dateFormatter');

module.exports = {
  EARLY_CHECKOUT_STATUS: ({ name, status, checkoutTime, reason, actualWorkingHours }) => {
    const isApproved = status.toLowerCase() === 'approved';
    const statusTitle = isApproved ? 'Early Checkout Request Approved' : 'Early Checkout Request Rejected';
    const statusMessage = isApproved 
      ? 'Your early checkout request has been approved. You may leave work at the requested time.'
      : 'We regret to inform you that your early checkout request has been rejected. For more information about this decision, please contact the HR department.';
    const additionalMessage = isApproved
      ? 'Please ensure all pending tasks are properly handed over before you leave.'
      : 'If you need to make another request, please submit it through the system.';
    const closingMessage = isApproved ? 'Thank you for your cooperation.' : 'Thank you for your understanding.';

    return `<!DOCTYPE html>
<html>
<body>
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333333;">
    <div style="background-color: #332771; padding: 15px; color: white;">
      <h2 style="margin: 0; color: white;">${statusTitle}</h2>
    </div>
    <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
      <p>Hi ${name},</p>
      <p>${statusMessage}</p>
      <p><strong>Request Details:</strong></p>
      <ul>
        <li>Status: <span style="color: ${isApproved ? '#4CAF50' : '#D84426'}; font-weight: bold;">${status.toUpperCase()}</span></li>
        <li>Requested Checkout Time: ${formatToIndianTimeString(checkoutTime)}</li>
        <li>Requested Date: ${formatToIndianDateString(checkoutTime)}</li>
        <li>Working Hours: ${actualWorkingHours.toFixed(2)} hours</li>
        <li>Reason: ${reason}</li>
      </ul>
      <p>${additionalMessage}</p>
      <p>${closingMessage}</p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`;
  }
}; 