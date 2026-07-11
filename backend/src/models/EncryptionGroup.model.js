const mongoose = require('mongoose');

const encryptionGroupSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  groupName:       { type: String, required: true, trim: true },
  keySalt:         { type: String, required: true },
  keyFingerprint:  { type: String, required: true },
  // Backup removed — zero-knowledge. Key file is the only recovery mechanism.
  version:    { type: Number, default: 1 },
  rotatedAt:  { type: Date },
}, { timestamps: true });

encryptionGroupSchema.index({ adminId: 1, userId: 1 });
encryptionGroupSchema.index({ keyFingerprint: 1 });

module.exports = mongoose.model('EncryptionGroup', encryptionGroupSchema);
