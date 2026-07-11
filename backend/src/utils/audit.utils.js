const AuditLog = require('../models/AuditLog.model');

const createAuditLog = async (adminId, action, opts = {}) => {
  try {
    await AuditLog.create({
      adminId,
      action,
      targetResource: opts.targetResource || null,
      targetId: opts.targetId || null,
      ipAddress: opts.ipAddress || null,
      userAgent: opts.userAgent || null,
      status: opts.status || 'success',
      meta: opts.meta || null,
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

const getIP = (req) => {
  return req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || 'unknown';
};

module.exports = { createAuditLog, getIP };
