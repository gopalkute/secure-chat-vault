const VaultFile = require('../models/VaultFile.model');
const EncryptionGroup = require('../models/EncryptionGroup.model');
const OTP = require('../models/OTP.model');
const { createAuditLog, getIP } = require('../utils/audit.utils');

exports.uploadVaultFile = async (req, res) => {
  try {
    const { userId, encryptionGroupId, encryptedName, displayNameHint, mimeType, sizeBytes, encryptedData, iv, authTag, keyFingerprint, fileType } = req.body;
    if (!userId || !encryptionGroupId || !encryptedName || !mimeType || !iv || !authTag || !keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    const group = await EncryptionGroup.findOne({ _id: encryptionGroupId, adminId: req.admin._id });
    if (!group) return res.status(403).json({ success: false, message: 'Encryption group not found' });
    if (group.keyFingerprint !== keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Incorrect password for this encryption group' });
    }
    const vault = await VaultFile.create({
      adminId: req.admin._id, userId, encryptionGroupId, encryptedName, displayNameHint,
      mimeType, sizeBytes: sizeBytes || 0, encryptedData, iv, authTag, keyFingerprint,
      fileType: fileType || 'other',
    });
    await createAuditLog(req.admin._id, 'VAULT_UPLOAD', { targetResource: 'VaultFile', targetId: vault._id, ipAddress: getIP(req), meta: { mimeType, fileType, sizeBytes } });
    res.status(201).json({ success: true, data: { _id: vault._id, displayNameHint: vault.displayNameHint, mimeType: vault.mimeType, fileType: vault.fileType, sizeBytes: vault.sizeBytes, createdAt: vault.createdAt } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVaultFiles = async (req, res) => {
  try {
    const { userId, fileType, groupId, page = 1, limit = 60 } = req.query;
    const query = { adminId: req.admin._id };
    if (userId) query.userId = userId;
    if (fileType) query.fileType = fileType;
    if (groupId) query.encryptionGroupId = groupId;
    const files = await VaultFile.find(query)
      .select('-encryptedData')
      .populate('userId', 'name profilePicture')
      .populate('encryptionGroupId', 'groupName keyFingerprint keySalt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(parseInt(limit));
    const total = await VaultFile.countDocuments(query);
    res.json({ success: true, data: files, total });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVaultFile = async (req, res) => {
  try {
    const file = await VaultFile.findOne({ _id: req.params.id, adminId: req.admin._id })
      .populate('userId', 'name')
      .populate('encryptionGroupId', 'groupName keyFingerprint keySalt');
    if (!file) return res.status(404).json({ success: false, message: 'File not found' });
    await createAuditLog(req.admin._id, 'VAULT_VIEW', { targetResource: 'VaultFile', targetId: file._id, ipAddress: getIP(req) });
    res.json({ success: true, data: file });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/vault/:id - re-upload re-encrypted file (used for key rotation)
exports.updateVaultFile = async (req, res) => {
  try {
    const { encryptedData, iv, authTag, keyFingerprint } = req.body;
    if (!encryptedData || !iv || !authTag || !keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    const file = await VaultFile.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!file) return res.status(404).json({ success: false, message: 'File not found' });
    file.encryptedData = encryptedData;
    file.iv = iv;
    file.authTag = authTag;
    file.keyFingerprint = keyFingerprint;
    await file.save();
    res.json({ success: true, data: { _id: file._id } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteVaultFile = async (req, res) => {
  try {
    const { otp } = req.body;
    const file = await VaultFile.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!file) return res.status(404).json({ success: false, message: 'File not found' });
    if (!otp) return res.status(400).json({ success: false, message: 'OTP required to delete vault file' });
    const otpRecord = await OTP.findOne({ email: req.admin.email, purpose: 'delete' });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });
    await VaultFile.deleteOne({ _id: file._id });
    await createAuditLog(req.admin._id, 'VAULT_DELETE', { targetResource: 'VaultFile', targetId: file._id, ipAddress: getIP(req) });
    res.json({ success: true, message: 'Vault file deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/vault/bulk-delete - delete multiple files with a single OTP
exports.bulkDeleteVaultFiles = async (req, res) => {
  try {
    const { otp, ids } = req.body;
    if (!otp) return res.status(400).json({ success: false, message: 'OTP required' });
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ success: false, message: 'No files selected' });
    const otpRecord = await OTP.findOne({ email: req.admin.email, purpose: 'delete' });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });

    const result = await VaultFile.deleteMany({ _id: { $in: ids }, adminId: req.admin._id });
    await createAuditLog(req.admin._id, 'VAULT_DELETE', { targetResource: 'VaultFile', ipAddress: getIP(req), meta: { bulk: true, count: result.deletedCount } });
    res.json({ success: true, message: `${result.deletedCount} file(s) deleted` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
