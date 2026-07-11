const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const sendOTPEmail = async (email, otp, purpose) => {
  const purposes = {
    '2fa': 'Two-Factor Authentication',
    'reset': 'Password Reset',
    'delete': 'Confirm Deletion',
    'key_action': 'Confirm Key Action',
  };
  const purposeLabel = purposes[purpose] || 'Verification';

  // In development, just log it
  if (process.env.NODE_ENV === 'development') {
    console.log(`\n========================================`);
    console.log(`OTP Email [${purposeLabel}] to: ${email}`);
    console.log(`OTP CODE: ${otp}`);
    console.log(`========================================\n`);
    return { success: true, dev: true };
  }

  const transporter = createTransporter();
  await transporter.sendMail({
    from: `"ChatVault" <${process.env.FROM_EMAIL}>`,
    to: email,
    subject: `ChatVault - ${purposeLabel} OTP`,
    html: `
      <div style="font-family:sans-serif;max-width:400px;margin:0 auto;">
        <h2 style="color:#534AB7;">ChatVault</h2>
        <p>Your ${purposeLabel} verification code is:</p>
        <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#534AB7;padding:20px;background:#f5f5f5;text-align:center;border-radius:8px;">
          ${otp}
        </div>
        <p style="color:#666;font-size:12px;">This code expires in ${purpose === 'reset' ? '10' : '5'} minutes.</p>
        <p style="color:#666;font-size:12px;">If you didn't request this, please ignore this email.</p>
      </div>
    `,
  });
  return { success: true };
};

module.exports = { sendOTPEmail };
