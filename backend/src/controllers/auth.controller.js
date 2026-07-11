const crypto = require('crypto');
const Admin = require('../models/Admin.model');
const OTP = require('../models/OTP.model');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt.utils');
const { sendOTPEmail } = require('../utils/email.utils');
const { createAuditLog, getIP } = require('../utils/audit.utils');

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, username, password } = req.body;
    if (!name || !email || !username || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    const existing = await Admin.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email or username already exists' });
    }
    const admin = await Admin.create({ name, email, username, password });
    const { accessToken, refreshToken } = generateTokens(admin._id);
    await createAuditLog(admin._id, 'LOGIN', { ipAddress: getIP(req), userAgent: req.headers['user-agent'], meta: { action: 'register' } });
    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      data: { accessToken, refreshToken, admin: { _id: admin._id, name: admin.name, email: admin.email, username: admin.username, twoFactorEnabled: admin.twoFactorEnabled } },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }
    const admin = await Admin.findOne({ $or: [{ email }, { username: email }] });
    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (admin.isLocked()) {
      return res.status(401).json({ success: false, message: 'Account temporarily locked. Try again later.' });
    }
    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;
      if (admin.failedLoginAttempts >= 5) {
        admin.lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
        admin.status = 'locked';
      }
      await admin.save();
      await createAuditLog(admin._id, 'LOGIN_FAILED', { ipAddress: getIP(req), status: 'failure' });
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    // Reset failed attempts
    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    admin.status = 'active';
    admin.lastLogin = new Date();
    await admin.save();

    if (admin.twoFactorEnabled) {
      const otp = OTP.generateOTP();
      const otpHash = await OTP.hashOTP(otp);
      await OTP.deleteMany({ email: admin.email, purpose: '2fa' });
      await OTP.create({ email: admin.email, otpHash, purpose: '2fa', expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
      await sendOTPEmail(admin.email, otp, '2fa');
      return res.json({ success: true, twoFactorRequired: true, email: admin.email, message: 'OTP sent to your email' });
    }

    const { accessToken, refreshToken } = generateTokens(admin._id);
    await createAuditLog(admin._id, 'LOGIN', { ipAddress: getIP(req), userAgent: req.headers['user-agent'] });
    res.json({
      success: true,
      data: { accessToken, refreshToken, admin: { _id: admin._id, name: admin.name, email: admin.email, username: admin.username, twoFactorEnabled: admin.twoFactorEnabled } },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/verify-otp
exports.verifyOTP = async (req, res) => {
  try {
    const { email, otp, purpose } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }
    const otpRecord = await OTP.findOne({ email, purpose: purpose || '2fa' });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    }
    if (otpRecord.expiresAt < new Date()) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ success: false, message: 'OTP expired' });
    }
    if (otpRecord.attempts >= 3) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ success: false, message: 'Too many attempts. Request a new OTP.' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      return res.status(400).json({ success: false, message: `Invalid OTP. ${3 - otpRecord.attempts} attempts remaining.` });
    }
    await OTP.deleteOne({ _id: otpRecord._id });

    if (purpose === '2fa') {
      const admin = await Admin.findOne({ email }).select('-password');
      const { accessToken, refreshToken } = generateTokens(admin._id);
      await createAuditLog(admin._id, 'LOGIN', { ipAddress: getIP(req), meta: { method: '2fa' } });
      return res.json({ success: true, data: { accessToken, refreshToken, admin: { _id: admin._id, name: admin.name, email: admin.email, username: admin.username, twoFactorEnabled: admin.twoFactorEnabled } } });
    }

    res.json({ success: true, message: 'OTP verified', email });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/refresh
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token required' });
    const decoded = verifyRefreshToken(refreshToken);
    const admin = await Admin.findById(decoded.adminId).select('-password');
    if (!admin) return res.status(401).json({ success: false, message: 'Admin not found' });
    const tokens = generateTokens(admin._id);
    res.json({ success: true, data: tokens });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
};

// POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    const admin = await Admin.findOne({ email });
    if (!admin) return res.json({ success: true, message: 'If the email exists, an OTP will be sent.' });
    const otp = OTP.generateOTP();
    const otpHash = await OTP.hashOTP(otp);
    await OTP.deleteMany({ email, purpose: 'reset' });
    await OTP.create({ email, otpHash, purpose: 'reset', expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
    await sendOTPEmail(email, otp, 'reset');
    res.json({ success: true, message: 'OTP sent to your email' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/reset-password
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'All fields required' });
    }
    const otpRecord = await OTP.findOne({ email, purpose: 'reset' });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired or invalid' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });
    const admin = await Admin.findOne({ email });
    admin.password = newPassword;
    await admin.save();
    await createAuditLog(admin._id, 'PASSWORD_RESET', { ipAddress: getIP(req) });
    res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/send-otp  (for 2FA toggle / destructive actions)
exports.sendActionOTP = async (req, res) => {
  try {
    const { purpose } = req.body;
    const admin = req.admin;
    const otp = OTP.generateOTP();
    const otpHash = await OTP.hashOTP(otp);
    await OTP.deleteMany({ email: admin.email, purpose: purpose || 'key_action' });
    await OTP.create({ email: admin.email, otpHash, purpose: purpose || 'key_action', expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
    await sendOTPEmail(admin.email, otp, purpose || 'key_action');
    res.json({ success: true, message: 'OTP sent to your email' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/toggle-2fa
exports.toggle2FA = async (req, res) => {
  try {
    const { otp } = req.body;
    const admin = req.admin;
    const otpRecord = await OTP.findOne({ email: admin.email, purpose: 'key_action' });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });
    const updated = await Admin.findByIdAndUpdate(admin._id, { twoFactorEnabled: !admin.twoFactorEnabled }, { new: true }).select('-password');
    const action = updated.twoFactorEnabled ? 'TWO_FACTOR_ENABLE' : 'TWO_FACTOR_DISABLE';
    await createAuditLog(admin._id, action, { ipAddress: getIP(req) });
    res.json({ success: true, message: `2FA ${updated.twoFactorEnabled ? 'enabled' : 'disabled'}`, twoFactorEnabled: updated.twoFactorEnabled });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  res.json({ success: true, data: req.admin });
};

// PUT /api/auth/me
exports.updateMe = async (req, res) => {
  try {
    const { name, profilePicture, username } = req.body;
    const update = { name, profilePicture };
    if (username && username !== req.admin.username) {
      const existing = await Admin.findOne({ username, _id: { $ne: req.admin._id } });
      if (existing) return res.status(409).json({ success: false, message: 'Username already taken' });
      update.username = username;
    }
    const updated = await Admin.findByIdAndUpdate(req.admin._id, update, { new: true }).select('-password');
    await createAuditLog(req.admin._id, 'PROFILE_UPDATE', { ipAddress: getIP(req) });
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/change-password (requires current password, no OTP)
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password are required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    }
    const admin = await Admin.findById(req.admin._id);
    const isMatch = await admin.comparePassword(currentPassword);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    admin.password = newPassword;
    await admin.save();
    await createAuditLog(req.admin._id, 'PASSWORD_CHANGE', { ipAddress: getIP(req) });
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
