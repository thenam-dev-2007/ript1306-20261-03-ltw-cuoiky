import mongoose from "mongoose";

const bookingComboSchema = new mongoose.Schema(
    {
        comboId: { type: mongoose.Schema.Types.ObjectId, ref: "Combo", required: true },
        name: { type: String, required: true },          // snapshot tên
        price: { type: Number, required: true, min: 0 }, // snapshot đơn giá
        quantity: { type: Number, required: true, min: 1 },
    },
    { _id: false }
);

const bookingSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },

        // Tiền vé (tổng giá ghế)
        ticketAmount: { type: Number, required: true, min: 0 },

        // Combo
        combos: { type: [bookingComboSchema], default: [] },
        comboAmount: { type: Number, default: 0, min: 0 },

        // Voucher (snapshot lúc áp)
        voucherId: { type: mongoose.Schema.Types.ObjectId, ref: "Voucher", default: null },
        voucherCode: { type: String, default: null },
        discountAmount: { type: Number, default: 0, min: 0 },

        // totalAmount = ticketAmount + comboAmount - discountAmount
        totalAmount: { type: Number, required: true, min: 0 },
        customerName: { type: String, trim: true, maxlength: 100, default: null },
        customerContact: { type: String, trim: true, maxlength: 120, default: null },
        status: {
            type: String,
            enum: ["PENDING", "CONFIRMED", "CANCELLED"],
            default: "PENDING",
        },
        cancelledAt: { type: Date, default: null },
        confirmedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

bookingSchema.path("totalAmount").validate(function (value) {
    return Math.abs(value - (this.ticketAmount + this.comboAmount - this.discountAmount)) < 0.01;
}, "Tổng tiền phải bằng tiền vé cộng combo trừ đi số tiền giảm giá");

bookingSchema.index({ status: 1, createdAt: 1 });      // job dọn booking hết hạn
bookingSchema.index({ showtimeId: 1, status: 1 });     // hủy suất chiếu
bookingSchema.index({ userId: 1, createdAt: -1 });     // lịch sử đặt vé
bookingSchema.index({ status: 1, confirmedAt: 1 });    // thống kê doanh thu

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
