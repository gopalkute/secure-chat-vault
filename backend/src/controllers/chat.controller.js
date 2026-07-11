const Chat = require('../models/Chat.model');
const EncryptionGroup = require('../models/EncryptionGroup.model');
const OTP = require('../models/OTP.model');
const { createAuditLog, getIP } = require('../utils/audit.utils');

exports.importChat = async (req, res) => {
  try {
    const { userId, encryptionGroupId, importType, encryptedMessages, iv, authTag, keyFingerprint, messageCount, mediaCount, chatStartDate, chatEndDate, mediaFiles } = req.body;
    if (!userId || !encryptionGroupId || !encryptedMessages || !iv || !authTag || !keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    const group = await EncryptionGroup.findOne({ _id: encryptionGroupId, adminId: req.admin._id });
    if (!group) return res.status(403).json({ success: false, message: 'Encryption group not found' });
    if (group.keyFingerprint !== keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Incorrect password for this encryption group' });
    }
    const chat = await Chat.create({
      adminId: req.admin._id, userId, encryptionGroupId, importType: importType || 'txt',
      encryptedMessages, iv, authTag, keyFingerprint,
      messageCount: messageCount || 0, mediaCount: mediaCount || 0,
      chatStartDate: chatStartDate ? new Date(chatStartDate) : null,
      chatEndDate: chatEndDate ? new Date(chatEndDate) : null,
      mediaFiles: mediaFiles || [],
    });
    await createAuditLog(req.admin._id, 'CHAT_IMPORT', { targetResource: 'Chat', targetId: chat._id, ipAddress: getIP(req), meta: { messageCount, importType, mediaCount } });
    res.status(201).json({ success: true, data: { _id: chat._id, messageCount: chat.messageCount, importType: chat.importType } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getChats = async (req, res) => {
  try {
    const { userId, groupId, page = 1, limit = 20 } = req.query;
    const query = { adminId: req.admin._id };
    if (userId) query.userId = userId;
    if (groupId) query.encryptionGroupId = groupId;
    const chats = await Chat.find(query)
      .select('-encryptedMessages')
      .populate('userId', 'name profilePicture')
      .populate('encryptionGroupId', 'groupName keyFingerprint keySalt version')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(parseInt(limit));
    const total = await Chat.countDocuments(query);
    res.json({ success: true, data: chats, total });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getChat = async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, adminId: req.admin._id })
      .populate('userId', 'name profilePicture')
      .populate('encryptionGroupId', 'groupName keyFingerprint keySalt version');
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });
    await createAuditLog(req.admin._id, 'CHAT_VIEW', { targetResource: 'Chat', targetId: chat._id, ipAddress: getIP(req) });
    res.json({ success: true, data: chat });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/chats/:id - re-upload re-encrypted message blob.
// Used for: (1) selective message deletion (2) key rotation re-encryption.
exports.updateChat = async (req, res) => {
  try {
    const { encryptedMessages, iv, authTag, keyFingerprint, messageCount } = req.body;
    if (!encryptedMessages || !iv || !authTag || !keyFingerprint) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }
    const chat = await Chat.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });

    chat.encryptedMessages = encryptedMessages;
    chat.iv = iv;
    chat.authTag = authTag;
    chat.keyFingerprint = keyFingerprint;
    if (typeof messageCount === 'number') chat.messageCount = messageCount;
    await chat.save();

    await createAuditLog(req.admin._id, 'CHAT_UPDATE', { targetResource: 'Chat', targetId: chat._id, ipAddress: getIP(req), meta: { messageCount } });
    res.json({ success: true, data: { _id: chat._id, messageCount: chat.messageCount } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteChat = async (req, res) => {
  try {
    const { otp } = req.body;
    const chat = await Chat.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });
    if (!otp) return res.status(400).json({ success: false, message: 'OTP required to delete chat' });
    const otpRecord = await OTP.findOne({ email: req.admin.email, purpose: 'delete' });
    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found' });
    }
    const isValid = await otpRecord.verifyOTP(otp);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    await OTP.deleteOne({ _id: otpRecord._id });
    await Chat.deleteOne({ _id: chat._id });
    await createAuditLog(req.admin._id, 'CHAT_DELETE', { targetResource: 'Chat', targetId: chat._id, ipAddress: getIP(req) });
    res.json({ success: true, message: 'Chat deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
