const transporter = require("../config/mailer");
const { generateTemplate } = require("./template");

class EmailService {
  static async sendEmail({ to, cc = [], type, context, attachments = [] }) {
    try {
      // Generate email template based on type
      const { subject, html } = await generateTemplate({
        type,
        context,
      });

      // Convert to array if single email is provided
      const toAddresses = Array.isArray(to) ? to : [to];
      
      // Convert CC to array if single email is provided
      const ccAddresses = Array.isArray(cc) ? cc : [cc];

      // Email configuration
      const mailOptions = {
        from: `"Emergence" <${process.env.SENDER_EMAIL}>`,
        to: toAddresses.join(","), // Join array with commas for nodemailer
        subject,
        html,
      };
      
      // Add CC if any
      if (ccAddresses.length > 0) {
        mailOptions.cc = ccAddresses.join(",");
      }

      // Add attachments if any
      if (attachments && attachments.length > 0) {
        mailOptions.attachments = attachments;
      }

      // Send email using Promise and await the result
      const result = await transporter.sendMail(mailOptions);
      return result;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = EmailService;
