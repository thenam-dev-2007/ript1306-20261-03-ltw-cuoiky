import crypto from "node:crypto";
import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema({
  ticketCode: {
    type: String,
    required: true,
    unique: true,
    default: () => crypto.randomBytes(12).toString("hex").toUpperCase(),
  },

  // n vé cùng trỏ về 1 booking (1 ghế = 1 vé)
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },

  // Trỏ tới document ghế của suất chiếu (_id của ShowtimeSeat)
  showtimeSeatId: { type: mongoose.Schema.Types.ObjectId, ref: "ShowtimeSeat", required: true },

  // Snapshot tại thời điểm xác nhận
  seatLabel: { type: String, required: true, trim: true, uppercase: true },
  seatType: { type: String, required: true, enum: ["normal", "vip"] },

  // Giá ghế gốc (chưa trừ voucher). Combo và voucher thuộc về Booking.
  price: { type: Number, required: true, min: 0 },

  status: { type: String, enum: ["valid", "used", "cancelled"], default: "valid" },
  usedAt: { type: Date, default: null },
  usedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },       // admin đã soát vé
  checkInMethod: { type: String, enum: ["qr", "code"], default: null },                // soát bằng QR hay nhập mã
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

// Một ghế chỉ có một vé trong một booking
ticketSchema.index({ bookingId: 1, showtimeSeatId: 1 }, { unique: true });

// Một ghế của suất chiếu chỉ có tối đa 1 vé còn hiệu lực (cần MongoDB >= 6.0 cho $in)
ticketSchema.index(
  { showtimeSeatId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["valid", "used"] } } }
);

ticketSchema.index({ bookingId: 1 });
ticketSchema.index({ userId: 1, createdAt: -1 });
ticketSchema.index({ showtimeId: 1, status: 1 });

export default mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);