const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  action: {
    type: String,
    enum: [
      'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'PASSWORD_RESET',
      'USER_CREATE', 'USER_UPDATE', 'USER_DELETE',
      'CHAT_IMPORT', 'CHAT_VIEW', 'CHAT_DELETE', 'CHAT_UPDATE',
      'VAULT_UPLOAD', 'VAULT_VIEW', 'VAULT_DELETE',
      'KEY_CREATE', 'KEY_ROTATE', 'KEY_DELETE',
      'SHARE_CREATE', 'SHARE_ACCESS', 'SHARE_REVOKE', 'SHARE_DELETE',
      'TWO_FACTOR_ENABLE', 'TWO_FACTOR_DISABLE', 'PASSWORD_CHANGE', 'PROFILE_UPDATE',
    ],
    required: true,
  },
  targetResource: { type: String },
  targetId: { type: mongoose.Schema.Types.ObjectId },
  ipAddress: { type: String },
  userAgent: { type: String },
  status: { type: String, enum: ['success', 'failure'], default: 'success' },
  meta: { type: mongoose.Schema.Types.Mixed },
}, { timestamps: true });

auditLogSchema.index({ adminId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
