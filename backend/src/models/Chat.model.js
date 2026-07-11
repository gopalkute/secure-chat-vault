const mongoose = require('mongoose');

const mediaFileSchema = new mongoose.Schema({
  originalName: { type: String },
  mimeType: { type: String },
  sizeBytes: { type: Number },
  r2Key: { type: String },
  encryptedName: { type: String },
  iv: { type: String, required: true },
  authTag: { type: String, required: true },
  keyFingerprint: { type: String, required: true },
}, { _id: true });

const chatSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  encryptionGroupId: { type: mongoose.Schema.Types.ObjectId, ref: 'EncryptionGroup', required: true },
  importType: { type: String, enum: ['txt', 'zip'], default: 'txt' },
  // Encrypted messages blob (base64 encoded AES-GCM ciphertext)
  encryptedMessages: { type: String, required: true },
  iv: { type: String, required: true },
  authTag: { type: String, required: true },
  keyFingerprint: { type: String, required: true },
  messageCount: { type: Number, default: 0 },
  mediaCount: { type: Number, default: 0 },
  chatStartDate: { type: Date },
  chatEndDate: { type: Date },
  // Media files metadata (no plaintext filenames stored)
  mediaFiles: [mediaFileSchema],
}, { timestamps: true });

chatSchema.index({ adminId: 1, userId: 1 });
chatSchema.index({ encryptionGroupId: 1 });
chatSchema.index({ importedAt: -1 });

module.exports = mongoose.model('Chat', chatSchema);
