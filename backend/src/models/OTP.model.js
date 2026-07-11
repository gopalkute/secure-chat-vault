const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  otpHash: { type: String, required: true },
  purpose: { type: String, enum: ['2fa', 'reset', 'delete', 'key_action'], required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, purpose: 1 });

otpSchema.statics.generateOTP = function () {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

otpSchema.statics.hashOTP = async function (otp) {
  return bcrypt.hash(otp, 8);
};

otpSchema.methods.verifyOTP = async function (otp) {
  return bcrypt.compare(otp, this.otpHash);
};

module.exports = mongoose.model('OTP', otpSchema);
