import mongoose from "mongoose";

const refreshTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, expires: 0 },
  revokedAt: { type: Date, default: null },
}, {
  timestamps: { createdAt: true, updatedAt: false },
});

export default mongoose.models.RefreshToken
  || mongoose.model("RefreshToken", refreshTokenSchema);
