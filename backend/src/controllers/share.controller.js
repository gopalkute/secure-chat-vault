const crypto = require('crypto');
const ShareLink = require('../models/ShareLink.model');
const Chat = require('../models/Chat.model');
const VaultFile = require('../models/VaultFile.model');
const { createAuditLog, getIP } = require('../utils/audit.utils');

exports.createShareLink = async (req, res) => {
  try {
    const { userId, resourceType, resourceId, expiresInHours = 24, oneTimeAccess = false, label = '' } = req.body;
    if (!userId || !resourceType || !resourceId) {
      return res.status(400).json({ success: false, message: 'userId, resourceType, resourceId required' });
    }
    let resource;
    if (resourceType === 'chat') {
      resource = await Chat.findOne({ _id: resourceId, adminId: req.admin._id });
    } else {
      resource = await VaultFile.findOne({ _id: resourceId, adminId: req.admin._id });
    }
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found' });

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    const shareLink = await ShareLink.create({
      adminId: req.admin._id, userId, resourceType, resourceId,
      shareTokenHash: tokenHash, rawToken, expiresAt, oneTimeAccess, label,
    });
    await createAuditLog(req.admin._id, 'SHARE_CREATE', { targetResource: 'ShareLink', targetId: shareLink._id, ipAddress: getIP(req), meta: { resourceType, oneTimeAccess, expiresInHours } });
    const shareUrl = `${process.env.FRONTEND_URL}/share/${rawToken}`;
    res.status(201).json({ success: true, data: { _id: shareLink._id, shareUrl, rawToken, expiresAt, oneTimeAccess, label } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getShareLinks = async (req, res) => {
  try {
    const links = await ShareLink.find({ adminId: req.admin._id })
      .populate('userId', 'name profilePicture')
      .sort({ createdAt: -1 });
    const data = links.map(l => ({
      _id: l._id, userId: l.userId, resourceType: l.resourceType, resourceId: l.resourceId,
      expiresAt: l.expiresAt, oneTimeAccess: l.oneTimeAccess, accessed: l.accessed,
      revoked: l.revoked, label: l.label, createdAt: l.createdAt,
      shareUrl: `${process.env.FRONTEND_URL}/share/${l.rawToken}`,
    }));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Public endpoint - no JWT
exports.accessShareLink = async (req, res) => {
  try {
    const { token } = req.params;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const shareLink = await ShareLink.findOne({ shareTokenHash: tokenHash });
    if (!shareLink) return res.status(404).json({ success: false, message: 'Share link not found' });
    if (shareLink.revoked) return res.status(403).json({ success: false, message: 'This share link has been revoked' });
    if (shareLink.expiresAt < new Date()) return res.status(410).json({ success: false, message: 'This share link has expired' });
    if (shareLink.oneTimeAccess && shareLink.accessed) return res.status(403).json({ success: false, message: 'This one-time link has already been used' });

    let resource;
    if (shareLink.resourceType === 'chat') {
      resource = await Chat.findById(shareLink.resourceId).populate('userId', 'name profilePicture').populate('encryptionGroupId', 'groupName keyFingerprint keySalt');
    } else {
      resource = await VaultFile.findById(shareLink.resourceId).populate('userId', 'name').populate('encryptionGroupId', 'groupName keyFingerprint keySalt');
    }
    if (!resource) return res.status(404).json({ success: false, message: 'Resource no longer exists' });

    if (shareLink.oneTimeAccess) {
      shareLink.accessed = true;
      shareLink.accessedAt = new Date();
      await shareLink.save();
    }
    await createAuditLog(shareLink.adminId, 'SHARE_ACCESS', { targetResource: 'ShareLink', targetId: shareLink._id, ipAddress: getIP(req), meta: { resourceType: shareLink.resourceType } });
    res.json({ success: true, data: { resource, resourceType: shareLink.resourceType, label: shareLink.label } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.revokeShareLink = async (req, res) => {
  try {
    const link = await ShareLink.findOneAndUpdate(
      { _id: req.params.id, adminId: req.admin._id },
      { revoked: true, revokedAt: new Date() },
      { new: true }
    );
    if (!link) return res.status(404).json({ success: false, message: 'Share link not found' });
    await createAuditLog(req.admin._id, 'SHARE_REVOKE', { targetResource: 'ShareLink', targetId: link._id, ipAddress: getIP(req) });
    res.json({ success: true, message: 'Share link revoked' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteShareLink = async (req, res) => {
  try {
    const link = await ShareLink.findOneAndDelete({ _id: req.params.id, adminId: req.admin._id });
    if (!link) return res.status(404).json({ success: false, message: 'Share link not found' });
    await createAuditLog(req.admin._id, 'SHARE_DELETE', { targetResource: 'ShareLink', targetId: link._id, ipAddress: getIP(req) });
    res.json({ success: true, message: 'Share link deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
