import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Tên không được để trống"],
    trim: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: [true, "Email không được để trống"],
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
  },
  passwordHash: {
    type: String,
    required: [true, "Mật khẩu không được để trống"],
    select: false,
  },
  role: {
    type: String,
    enum: ["member", "admin"],
    default: "member",
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  phone: { type: String, trim: true, maxlength: 20, default: "" },
  passwordChangedAt: { type: Date },
  resetPasswordOTP: { type: String, select: false },
  resetPasswordOTPExpires: { type: Date },
  resetPasswordOTPAttempts: { type: Number, default: 0 },
  resetPasswordOTPLockedUntil: { type: Date },
  resetPasswordOTPResendAt: { type: Date },
  resetPasswordVerified: { type: Boolean, default: false },
  resetPasswordVerifiedAt: { type: Date },
  emailVerified: { type: Boolean, default: false },
  emailOTP: { type: String, select: false },
  emailOTPExpires: { type: Date },
  emailOTPAttempts: { type: Number, default: 0 },
  emailOTPLockedUntil: { type: Date },
  otpResendAt: { type: Date },
}, {
  timestamps: true,
});

export default mongoose.models.User || mongoose.model("User", userSchema);