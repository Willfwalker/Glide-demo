const nodemailer = require('nodemailer');

/**
 * Feedback Controller
 * Handles user feedback submissions via email
 */

// Create email transporter
// For production, you should use environment variables for email credentials
const createTransporter = () => {
  // Check if email credentials are configured
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASS;
  const emailService = process.env.EMAIL_SERVICE || 'gmail';

  // Debug logging
  console.log('Email configuration check:', {
    emailUser: emailUser ? `${emailUser.substring(0, 5)}...` : 'NOT SET',
    emailPass: emailPass ? 'SET (hidden)' : 'NOT SET',
    emailService,
    hasUser: !!emailUser,
    hasPass: !!emailPass
  });

  if (!emailUser || !emailPass) {
    console.warn('Email credentials not configured. Feedback will be logged but not sent.');
    return null;
  }

  // Remove spaces from app password if present
  const cleanedPass = emailPass.replace(/\s+/g, '');

  return nodemailer.createTransport({
    service: emailService,
    auth: {
      user: emailUser,
      pass: cleanedPass,
    },
  });
};

const feedbackController = {
  /**
   * Submit user feedback
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  submitFeedback: async (req, res) => {
    try {
      const { feedback, email } = req.body;

      // Validate feedback
      if (!feedback || !feedback.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Feedback is required',
        });
      }

      // Get user info if authenticated
      const userId = req.user?.uid || 'Anonymous';
      const userEmail = email || req.user?.email || 'Not provided';

      // Log feedback
      console.log('=== New Feedback Submission ===');
      console.log('User ID:', userId);
      console.log('User Email:', userEmail);
      console.log('Feedback:', feedback.trim());
      console.log('Timestamp:', new Date().toISOString());
      console.log('==============================');

      // Try to send email if configured
      const transporter = createTransporter();
      
      if (transporter) {
        try {
          const recipientEmail = process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER;
          
          const mailOptions = {
            from: process.env.EMAIL_USER,
            to: recipientEmail,
            subject: `Glide Feedback from ${userId}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4F46E5;">New Feedback Submission</h2>
                <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <p><strong>User ID:</strong> ${userId}</p>
                  <p><strong>Email:</strong> ${userEmail}</p>
                  <p><strong>Timestamp:</strong> ${new Date().toLocaleString()}</p>
                </div>
                <div style="background-color: #ffffff; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
                  <h3 style="margin-top: 0;">Feedback:</h3>
                  <p style="white-space: pre-wrap;">${feedback.trim()}</p>
                </div>
              </div>
            `,
            text: `
New Feedback Submission

User ID: ${userId}
Email: ${userEmail}
Timestamp: ${new Date().toLocaleString()}

Feedback:
${feedback.trim()}
            `,
          };

          await transporter.sendMail(mailOptions);
          console.log('Feedback email sent successfully');
        } catch (emailError) {
          console.error('Failed to send feedback email:', emailError);
          // Don't fail the request if email fails - feedback is still logged
        }
      }

      res.status(200).json({
        success: true,
        message: 'Thank you for your feedback!',
      });
    } catch (error) {
      console.error('Error submitting feedback:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to submit feedback',
      });
    }
  },
};

module.exports = feedbackController;

