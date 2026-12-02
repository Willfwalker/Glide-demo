const nodemailer = require('nodemailer');

const demoRequestController = {
  submitDemoRequest: async (req, res) => {
    try {
      const { name, email, organization, role, contactMethod, reason, additionalInfo } = req.body;

      // Validate required fields
      if (!name || !email || !reason) {
        return res.status(400).json({
          success: false,
          message: 'Name, email, and reason are required fields'
        });
      }

      // Create email transporter
      const transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });

      // Format the email content
      const emailContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">New Demo Request</h1>
          </div>

          <div style="padding: 30px; background-color: #f9fafb;">
            <h2 style="color: #1f2937; margin-top: 0;">Contact Information</h2>

            <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <p style="margin: 10px 0;"><strong>Name:</strong> ${name}</p>
              <p style="margin: 10px 0;"><strong>Email:</strong> ${email}</p>
              ${organization ? `<p style="margin: 10px 0;"><strong>Organization:</strong> ${organization}</p>` : ''}
              ${role ? `<p style="margin: 10px 0;"><strong>Role:</strong> ${role}</p>` : ''}
              <p style="margin: 10px 0;"><strong>Preferred Contact:</strong> ${contactMethod}</p>
            </div>

            <h2 style="color: #1f2937;">Reason for Demo</h2>
            <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <p style="margin: 0; white-space: pre-wrap;">${reason}</p>
            </div>

            ${additionalInfo ? `
              <h2 style="color: #1f2937;">Additional Information</h2>
              <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; white-space: pre-wrap;">${additionalInfo}</p>
              </div>
            ` : ''}

            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 12px;">
              <p>Submitted on ${new Date().toLocaleString()}</p>
            </div>
          </div>
        </div>
      `;

      const textContent = `
New Demo Request

Contact Information:
- Name: ${name}
- Email: ${email}
${organization ? `- Organization: ${organization}` : ''}
${role ? `- Role: ${role}` : ''}
- Preferred Contact: ${contactMethod}

Reason for Demo:
${reason}

${additionalInfo ? `Additional Information:\n${additionalInfo}` : ''}

Submitted on ${new Date().toLocaleString()}
      `;

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER,
        subject: `Demo Request from ${name}`,
        text: textContent,
        html: emailContent
      };

      // Send email
      try {
        await transporter.sendMail(mailOptions);
        console.log('Demo request email sent successfully');
      } catch (emailError) {
        console.error('Error sending demo request email:', emailError);
        // Still return success to user, but log the error
      }

      // Log the demo request
      console.log('Demo Request Received:', {
        name,
        email,
        organization,
        role,
        contactMethod,
        reason: reason.substring(0, 100) + '...',
        timestamp: new Date().toISOString()
      });

      return res.status(200).json({
        success: true,
        message: 'Demo request submitted successfully'
      });

    } catch (error) {
      console.error('Error processing demo request:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to submit demo request'
      });
    }
  }
};

module.exports = demoRequestController;
