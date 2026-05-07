module.exports = ({ name, email, temporaryPassword, websiteUrl }) => `
  <!DOCTYPE html>
  <html>
    <body>
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 5px;">
        <h2 style="color: #333;">Welcome to Abhyoday!</h2>
        <p>Hi ${name},</p>
        <p>We're excited to have you on board.</p>
        
        <div style="background-color: #f9f9f9; padding: 15px; margin: 20px 0; border-left: 4px solid #332771; border-radius: 3px;">
          <h3 style="margin-top: 0; color: #332771;">Your Login Credentials</h3>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Password:</strong> ${temporaryPassword}</p>
          <p><strong>Website:</strong> <a href="${websiteUrl}" style="color: #2196F3; text-decoration: none;">${websiteUrl}</a></p>
        </div>
        
        <p>Please use these credentials to log in. For security reasons, we recommend changing your password after your first login.</p>
        <p>Get ready to explore and make the most of our platform. If you have any questions, feel free to reach out—we're here to help!</p>
        <p>Enjoy your journey with us.</p>
        <p>Best regards,<br>Mindefy Team</p>
      </div>
    </body>
  </html>
`;
