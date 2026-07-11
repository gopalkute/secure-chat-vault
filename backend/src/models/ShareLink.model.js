const mongoose = require('mongoose');

const shareLinkSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resourceType: { type: String, enum: ['chat', 'vault'], required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  shareTokenHash: { type: String, required: true, unique: true },
  // Stored so the admin can re-copy the link from the UI later.
  // Tradeoff: anyone with database access could read active share tokens directly.
  // This is acceptable for an admin-managed vault but documented here for transparency.
  rawToken: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  oneTimeAccess: { type: Boolean, default: false },
  accessed: { type: Boolean, default: false },
  accessedAt: { type: Date },
  revoked: { type: Boolean, default: false },
  revokedAt: { type: Date },
  label: { type: String, default: '' },
}, { timestamps: true });

shareLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
shareLinkSchema.index({ adminId: 1 });

module.exports = mongoose.model('ShareLink', shareLinkSchema);
