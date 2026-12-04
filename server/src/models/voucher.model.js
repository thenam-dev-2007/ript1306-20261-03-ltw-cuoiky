import mongoose from "mongoose";

const voucherSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    minlength: 2,
    maxlength: 40,
    match: [/^[A-Z0-9_-]+$/, "Mã voucher chỉ được gồm chữ A-Z, số, gạch ngang hoặc gạch dưới"],
  },
  description: { type: String, trim: true, default: "" },
  discountType: { type: String, required: true, enum: ["percent", "fixed"] },
  discountValue: { type: Number, required: true, min: 0 },
  minOrderAmount: { type: Number, min: 0, default: 0 },

  // Chỉ dùng cho voucher "percent": số tiền giảm tối đa (VD giảm 20% nhưng tối đa 50.000)
  maxDiscountAmount: {
    type: Number,
    min: [1, "Số tiền giảm tối đa phải lớn hơn 0"],
    default: null,
  },

  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  usageLimit: { type: Number, required: true, min: 1, validate: Number.isInteger },
  usedCount: { type: Number, min: 0, default: 0, validate: Number.isInteger },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, collection: "vouchers" });

// Voucher fixed không dùng mức tối đa, đưa về null cho dữ liệu sạch
voucherSchema.pre("validate", function () {
  if (this.discountType === "fixed") this.maxDiscountAmount = null;
});

voucherSchema.path("discountValue").validate(function (value) {
  return this.discountType === "percent" ? value > 0 && value <= 100 : value > 0;
}, "Giá trị giảm giá không hợp lệ");
voucherSchema.pre("validate", function () {
  // Voucher fixed không dùng mức tối đa, đưa về null cho dữ liệu sạch
  if (this.discountType === "fixed") this.maxDiscountAmount = null;

  if (this.discountType === "percent" && this.discountValue > 100) {
    this.invalidate("discountValue", "Giá trị giảm giá không hợp lệ");
  }
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate("endDate", "Ngày kết thúc phải sau ngày bắt đầu");
  }
  if (this.usedCount > this.usageLimit) {
    this.invalidate("usageLimit", "Giới hạn lượt dùng không được nhỏ hơn số lượt đã dùng");
  }
});

export default mongoose.models.Voucher || mongoose.model("Voucher", voucherSchema);