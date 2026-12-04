import mongoose from "mongoose";

const voucherUsageSchema = new mongoose.Schema({
  voucherId: { type: mongoose.Schema.Types.ObjectId, ref: "Voucher", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
  createdAt: { type: Date, default: Date.now },
}, { collection: "voucherusages", versionKey: false });

voucherUsageSchema.index({ voucherId: 1, userId: 1 }, { unique: true });
voucherUsageSchema.index({ bookingId: 1 });

export default mongoose.models.VoucherUsage
  || mongoose.model("VoucherUsage", voucherUsageSchema);
