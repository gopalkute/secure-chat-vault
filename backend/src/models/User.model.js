const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, trim: true },
  profilePicture: { type: String, default: '' },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

userSchema.index({ adminId: 1 });
userSchema.index({ adminId: 1, name: 'text' });

module.exports = mongoose.model('User', userSchema);
