/**
 * Test Email Configuration
 * Run this script to verify your email settings are working
 * Usage: node test-email.js
 */

require('dotenv').config();
const nodemailer = require('nodemailer');

console.log('Testing email configuration...\n');

// Check environment variables
console.log('Environment Variables:');
console.log('  EMAIL_SERVICE:', process.env.EMAIL_SERVICE || 'NOT SET');
console.log('  EMAIL_USER:', process.env.EMAIL_USER || 'NOT SET');
console.log('  EMAIL_PASS:', process.env.EMAIL_PASS ? 'SET (hidden)' : 'NOT SET');
console.log('  FEEDBACK_EMAIL:', process.env.FEEDBACK_EMAIL || 'NOT SET');
console.log('');

if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.error('❌ Error: EMAIL_USER and EMAIL_PASS must be set in .env file');
  process.exit(1);
}

// Remove spaces from password
const cleanedPass = process.env.EMAIL_PASS.replace(/\s+/g, '');

// Create transporter
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: cleanedPass,
  },
});

console.log('Attempting to send test email...\n');

// Send test email
const mailOptions = {
  from: process.env.EMAIL_USER,
  to: process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER,
  subject: 'Glide Feedback - Test Email',
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #4F46E5;">✅ Email Configuration Test</h2>
      <p>This is a test email from your Glide feedback system.</p>
      <p>If you're reading this, your email configuration is working correctly!</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
      <p style="color: #6b7280; font-size: 14px;">
        <strong>Configuration:</strong><br>
        Service: ${process.env.EMAIL_SERVICE || 'gmail'}<br>
        From: ${process.env.EMAIL_USER}<br>
        To: ${process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER}<br>
        Timestamp: ${new Date().toLocaleString()}
      </p>
    </div>
  `,
  text: `
Email Configuration Test

This is a test email from your Glide feedback system.
If you're reading this, your email configuration is working correctly!

Configuration:
Service: ${process.env.EMAIL_SERVICE || 'gmail'}
From: ${process.env.EMAIL_USER}
To: ${process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER}
Timestamp: ${new Date().toLocaleString()}
  `,
};

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.error('❌ Failed to send test email:');
    console.error(error);
    console.error('\nTroubleshooting tips:');
    console.error('1. Make sure you\'re using an App Password (not your regular password) for Gmail');
    console.error('2. Generate an App Password at: https://myaccount.google.com/apppasswords');
    console.error('3. Ensure 2-factor authentication is enabled on your Google account');
    console.error('4. Check that EMAIL_USER and EMAIL_PASS are correct in your .env file');
    process.exit(1);
  } else {
    console.log('✅ Test email sent successfully!');
    console.log('Message ID:', info.messageId);
    console.log('\nCheck your inbox at:', process.env.FEEDBACK_EMAIL || process.env.EMAIL_USER);
    console.log('\nYour feedback system is ready to use! 🎉');
    process.exit(0);
  }
});

