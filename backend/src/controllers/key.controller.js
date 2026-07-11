const EncryptionGroup = require('../models/EncryptionGroup.model');
const Chat            = require('../models/Chat.model');
const VaultFile       = require('../models/VaultFile.model');
const OTP             = require('../models/OTP.model');
const { createAuditLog, getIP } = require('../utils/audit.utils');

exports.createGroup = async (req, res) => {
  try {
    const { userId, groupName, keySalt, keyFingerprint } = req.body;
    if (!userId || !groupName || !keySalt || !keyFingerprint)
      return res.status(400).json({ success: false, message: 'userId, groupName, keySalt, keyFingerprint are required' });

    const group = await EncryptionGroup.create({
      adminId: req.admin._id, userId, groupName, keySalt, keyFingerprint,
    });
    await createAuditLog(req.admin._id, 'KEY_CREATE', {
      targetResource: 'EncryptionGroup', targetId: group._id, ipAddress: getIP(req),
    });
    res.status(201).json({ success: true, data: {
      _id: group._id, groupName: group.groupName, keySalt: group.keySalt,
      keyFingerprint: group.keyFingerprint, version: group.version, userId: group.userId,
    }});
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getGroups = async (req, res) => {
  try {
    const query = { adminId: req.admin._id };
    if (req.query.userId) query.userId = req.query.userId;
    const groups = await EncryptionGroup.find(query)
      .populate('userId', 'name profilePicture')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: groups });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getGroup = async (req, res) => {
  try {
    const group = await EncryptionGroup.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
    res.json({ success: true, data: group });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Rotate = change password. Client sends new keySalt + new fingerprint after
// re-encrypting all content in the browser.
exports.rotateKey = async (req, res) => {
  try {
    const { otp, newKeySalt, newKeyFingerprint } = req.body;
    if (!otp || !newKeySalt || !newKeyFingerprint)
      return res.status(400).json({ success: false, message: 'otp, newKeySalt, newKeyFingerprint required' });

    const group = await EncryptionGroup.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });

    const otpRecord = await OTP.findOne({ email: req.admin.email, purpose: 'key_action' });
    if (!otpRecord || otpRecord.expiresAt < new Date())
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    if (!(await otpRecord.verifyOTP(otp)))
      return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });

    group.keySalt        = newKeySalt;
    group.keyFingerprint = newKeyFingerprint;
    group.version       += 1;
    group.rotatedAt      = new Date();
    await group.save();

    await createAuditLog(req.admin._id, 'KEY_ROTATE', {
      targetResource: 'EncryptionGroup', targetId: group._id,
      ipAddress: getIP(req), meta: { version: group.version },
    });
    res.json({ success: true, data: {
      _id: group._id, keySalt: group.keySalt,
      keyFingerprint: group.keyFingerprint, version: group.version,
    }});
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteGroup = async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp) return res.status(400).json({ success: false, message: 'OTP required' });

    const group = await EncryptionGroup.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });

    const otpRecord = await OTP.findOne({ email: req.admin.email, purpose: 'key_action' });
    if (!otpRecord || otpRecord.expiresAt < new Date())
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    if (!(await otpRecord.verifyOTP(otp)))
      return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });

    const chatCount  = await Chat.countDocuments({ adminId: req.admin._id, encryptionGroupId: group._id });
    const vaultCount = await VaultFile.countDocuments({ adminId: req.admin._id, encryptionGroupId: group._id });

    await EncryptionGroup.deleteOne({ _id: group._id });
    await createAuditLog(req.admin._id, 'KEY_DELETE', {
      targetResource: 'EncryptionGroup', targetId: group._id, ipAddress: getIP(req),
    });
    res.json({ success: true, message: `Group deleted. ${chatCount} chat(s) and ${vaultCount} file(s) are permanently inaccessible without the key.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
