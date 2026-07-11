const mongoose = require('mongoose');

const vaultFileSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  encryptionGroupId: { type: mongoose.Schema.Types.ObjectId, ref: 'EncryptionGroup', required: true },
  // Encrypted filename so server never knows the real name
  encryptedName: { type: String, required: true },
  displayNameHint: { type: String }, // e.g. "document.pdf" - admin can choose to store or not
  mimeType: { type: String, required: true },
  sizeBytes: { type: Number, required: true },
  // For local storage MVP - store encrypted base64 in DB (< 10MB files)
  encryptedData: { type: String },
  // For R2 storage (future)
  r2Key: { type: String },
  iv: { type: String, required: true },
  authTag: { type: String, required: true },
  keyFingerprint: { type: String, required: true },
  fileType: { type: String, enum: ['image', 'video', 'document', 'audio', 'other'], default: 'other' },
}, { timestamps: true });

vaultFileSchema.index({ adminId: 1, userId: 1 });
vaultFileSchema.index({ encryptionGroupId: 1 });
vaultFileSchema.index({ createdAt: -1 });

module.exports = mongoose.model('VaultFile', vaultFileSchema);
