const User = require('../models/User.model');
const Chat = require('../models/Chat.model');
const VaultFile = require('../models/VaultFile.model');
const EncryptionGroup = require('../models/EncryptionGroup.model');
const { createAuditLog, getIP } = require('../utils/audit.utils');

exports.createUser = async (req, res) => {
  try {
    const { name, mobile, notes, profilePicture } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Name is required' });
    const user = await User.create({ adminId: req.admin._id, name, mobile, notes, profilePicture: profilePicture || '' });
    await createAuditLog(req.admin._id, 'USER_CREATE', { targetResource: 'User', targetId: user._id, ipAddress: getIP(req) });
    res.status(201).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 20 } = req.query;
    const query = { adminId: req.admin._id };
    if (status) query.status = status;
    if (search) query.$text = { $search: search };
    const users = await User.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit));
    const total = await User.countDocuments(query);
    // Attach chat/vault counts
    const enriched = await Promise.all(users.map(async (u) => {
      const chatCount = await Chat.countDocuments({ adminId: req.admin._id, userId: u._id });
      const vaultCount = await VaultFile.countDocuments({ adminId: req.admin._id, userId: u._id });
      return { ...u.toObject(), chatCount, vaultCount };
    }));
    res.json({ success: true, data: enriched, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUser = async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const chatCount = await Chat.countDocuments({ adminId: req.admin._id, userId: user._id });
    const vaultCount = await VaultFile.countDocuments({ adminId: req.admin._id, userId: user._id });
    const encryptionGroups = await EncryptionGroup.find({ adminId: req.admin._id, userId: user._id }).select('-encryptedKeyBackup');
    res.json({ success: true, data: { ...user.toObject(), chatCount, vaultCount, encryptionGroups } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { name, mobile, notes, profilePicture, status } = req.body;
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, adminId: req.admin._id },
      { name, mobile, notes, profilePicture, status },
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    await createAuditLog(req.admin._id, 'USER_UPDATE', { targetResource: 'User', targetId: user._id, ipAddress: getIP(req) });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.params.id, adminId: req.admin._id });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    // Cascade delete
    await Chat.deleteMany({ adminId: req.admin._id, userId: user._id });
    await VaultFile.deleteMany({ adminId: req.admin._id, userId: user._id });
    await EncryptionGroup.deleteMany({ adminId: req.admin._id, userId: user._id });
    await User.deleteOne({ _id: user._id });
    await createAuditLog(req.admin._id, 'USER_DELETE', { targetResource: 'User', targetId: user._id, ipAddress: getIP(req) });
    res.json({ success: true, message: 'User and all associated data deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
