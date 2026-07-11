const AuditLog = require('../models/AuditLog.model');
const User = require('../models/User.model');
const Chat = require('../models/Chat.model');
const VaultFile = require('../models/VaultFile.model');
const ShareLink = require('../models/ShareLink.model');

// AUDIT CONTROLLER
exports.getLogs = async (req, res) => {
  try {
    const { action, page = 1, limit = 30 } = req.query;
    const query = { adminId: req.admin._id };
    if (action) query.action = action;
    const logs = await AuditLog.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(parseInt(limit));
    const total = await AuditLog.countDocuments(query);
    res.json({ success: true, data: logs, total });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DASHBOARD CONTROLLER
exports.getDashboard = async (req, res) => {
  try {
    const adminId = req.admin._id;
    const [totalUsers, totalChats, totalVaultFiles, activeShareLinks, recentUsers, recentActivity, totalMessages] = await Promise.all([
      User.countDocuments({ adminId }),
      Chat.countDocuments({ adminId }),
      VaultFile.countDocuments({ adminId }),
      ShareLink.countDocuments({ adminId, revoked: false, expiresAt: { $gt: new Date() } }),
      User.find({ adminId }).sort({ createdAt: -1 }).limit(5),
      AuditLog.find({ adminId }).sort({ createdAt: -1 }).limit(10),
      Chat.aggregate([{ $match: { adminId } }, { $group: { _id: null, total: { $sum: '$messageCount' } } }]),
    ]);
    const msgTotal = totalMessages[0]?.total || 0;

    // Enrich recent users with counts
    const enrichedUsers = await Promise.all(recentUsers.map(async (u) => {
      const chatCount = await Chat.countDocuments({ adminId, userId: u._id });
      const vaultCount = await VaultFile.countDocuments({ adminId, userId: u._id });
      return { ...u.toObject(), chatCount, vaultCount };
    }));

    res.json({
      success: true,
      data: {
        stats: { totalUsers, totalChats, totalVaultFiles, activeShareLinks, totalMessages: msgTotal },
        recentUsers: enrichedUsers,
        recentActivity,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
