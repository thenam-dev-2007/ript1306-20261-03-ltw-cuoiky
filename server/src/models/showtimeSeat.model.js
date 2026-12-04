import mongoose from "mongoose";

const showtimeSeatSchema = new mongoose.Schema(
    {
        showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
        roomId: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
        seatId: { type: mongoose.Schema.Types.ObjectId, required: true },

        seatNumber: { type: String, required: true },
        seatType: { type: String, enum: ["normal", "vip"], default: "normal" },
        seatRow: { type: Number, required: true }, // dùng để sắp xếp / vẽ sơ đồ
        seatCol: { type: Number, required: true },

        price: { type: Number, required: true },

        status: {
            type: String,
            enum: ["AVAILABLE", "LOCKED", "BOOKED", "CANCELLED"],
            default: "AVAILABLE",
        },

        lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        lockedUntil: { type: Date, default: null },
        bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null },
    },
    { timestamps: true, collection: "showtimeseats" }
);

// Một ghế chỉ có một document trong một suất chiếu
showtimeSeatSchema.index({ showtimeId: 1, seatId: 1 }, { unique: true });
showtimeSeatSchema.index({ showtimeId: 1, seatNumber: 1 }, { unique: true });

// Phục vụ job dọn ghế hết hạn: chỉ index các ghế đang LOCKED
showtimeSeatSchema.index({ lockedUntil: 1 }, { partialFilterExpression: { status: "LOCKED" } });
showtimeSeatSchema.index({ bookingId: 1 });

const showtimeSeat = mongoose.model("ShowtimeSeat", showtimeSeatSchema);

export default showtimeSeat;
