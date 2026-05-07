const { formatToIndianDateString, formatToIndianTimeString } = require('../utils/dateFormatter');

module.exports = {
  FORGOT_CHECKOUT_STATUS: ({ name, status, checkoutTime, reason, actualWorkingHours, markAsHalfDay, approvedRequestsThisMonth, remainingRequests }) => {
    const isApproved = status.toLowerCase() === 'approved';
    const checkoutTimeDate = new Date(checkoutTime);
    const formattedDate = formatToIndianDateString(checkoutTimeDate);
    const formattedTime = formatToIndianTimeString(checkoutTimeDate);
    
    const statusTitle = isApproved ? 'Forgot Checkout Request Approved' : 'Forgot Checkout Request Rejected';
    const statusMessage = isApproved 
      ? 'Your forgot checkout request has been approved. Your attendance record has been updated with the requested checkout time.'
      : 'We regret to inform you that your forgot checkout request has been rejected. For more information about this decision, please contact the HR department.';
    
    const halfDayMessage = markAsHalfDay 
      ? '<p><strong>Note:</strong> This request has been marked as half-day leave since you have exceeded the limit of two forgot checkout requests per month.</p>' 
      : '';
    
    const limitMessage = approvedRequestsThisMonth !== undefined
      ? `<p><strong>Monthly Limit:</strong> You have used ${approvedRequestsThisMonth} out of 2 forgot checkout requests for this month. ${remainingRequests > 0 ? `You have ${remainingRequests} requests remaining.` : 'You have reached your monthly limit.'}</p>`
      : '';
    
    const additionalMessage = isApproved
      ? 'Please remember to checkout properly in the future. Regular attendance tracking helps maintain accurate records.'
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
        <li>Requested Checkout Date: ${formattedDate}</li>
        <li>Requested Checkout Time: ${formattedTime}</li>
        <li>Working Hours: ${actualWorkingHours.toFixed(2)} hours</li>
        <li>Reason: ${reason}</li>
        ${markAsHalfDay ? '<li><span style="color: #D84426;">Half-day leave applied</span></li>' : ''}
        ${approvedRequestsThisMonth !== undefined ? `<li>Approved Requests This Month: <strong>${approvedRequestsThisMonth} of 2</strong></li>` : ''}
      </ul>
      ${halfDayMessage}
      ${limitMessage}
      <p>${additionalMessage}</p>
      <p>${closingMessage}</p>
      <p>Best regards,<br>Mindefy Team</p>
    </div>
  </div>
</body>
</html>`;
  }
}; 