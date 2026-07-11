const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8 },
  twoFactorEnabled: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'locked'], default: 'active' },
  failedLoginAttempts: { type: Number, default: 0 },
  lockedUntil: { type: Date },
  lastLogin: { type: Date },
  profilePicture: { type: String },
}, { timestamps: true });

adminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

adminSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.password);
};

adminSchema.methods.isLocked = function () {
  if (this.lockedUntil && this.lockedUntil > Date.now()) return true;
  return false;
};

module.exports = mongoose.model('Admin', adminSchema);
