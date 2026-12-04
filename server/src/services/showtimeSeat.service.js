import mongoose from "mongoose";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import BookingRepository from "../repositories/booking.repository.js";
import AppError from "../utils/AppError.js";
import { SEAT_HOLD_DURATION_MS, HOLD_GRACE_MS } from "../config/booking.js";
import { emitSeatRefs } from "../config/socket.js";

const isId = (value) => mongoose.isObjectIdOrHexString(value);

const rowLabel = (row) => {
    let value = row;
    let label = "";
    while (value > 0) {
        value -= 1;
        label = String.fromCharCode(65 + (value % 26)) + label;
        value = Math.floor(value / 26);
    }
    return label;
};

// 1. Sơ đồ ghế
// Ghế LOCKED đã hết hạn được hiển thị là AVAILABLE ngay, không cần chờ job dọn dẹp.
// Key trả về cho client giữ snake_case để không vỡ API.
const getSeatMap = async ({ showtimeId, userId }) => {
    if (!isId(showtimeId)) throw new AppError("Suất chiếu không hợp lệ", 400);

    const showtime = await ShowtimeRepository.findById(showtimeId);
    if (!showtime) throw new AppError("Không tìm thấy suất chiếu", 404);
    if (showtime.status !== "scheduled") throw new AppError("Suất chiếu đã bị hủy", 410);
    if (showtime.startTime <= new Date()) {
        throw new AppError("Suất chiếu đã bắt đầu, không thể đặt vé", 410);
    }

    const rawSeats = await ShowtimeSeatRepository.findSeatsByShowtime(showtimeId);
    if (rawSeats.length === 0) throw new AppError("Suất chiếu chưa có sơ đồ ghế", 404);

    const now = new Date();
    const summary = { total: 0, available: 0, locked: 0, booked: 0, cancelled: 0 };

    const seats = rawSeats
        .map((seat) => {
            const lockExpired = seat.status === "LOCKED" && seat.lockedUntil <= now;
            const status = lockExpired ? "AVAILABLE" : seat.status;

            summary.total += 1;
            summary[status.toLowerCase()] += 1;

            return {
                seat_id: seat.seatId,
                seat_number: seat.seatNumber,
                seat_type: seat.seatType,
                seat_row: seat.seatRow,
                seat_col: seat.seatCol,
                price: seat.price,
                status,
                // Không trả lockedBy của người khác, chỉ cho biết ghế có phải của mình không
                is_mine:
                    status === "LOCKED" &&
                    !!userId &&
                    String(seat.lockedBy) === String(userId),
            };
        })
        .sort((a, b) => a.seat_row - b.seat_row || a.seat_col - b.seat_col);

    let myHold = null;
    if (userId) {
        const [hold] = await BookingRepository.findActivePendingByUserAndShowtime({
            userId,
            showtimeId,
            since: new Date(Date.now() - SEAT_HOLD_DURATION_MS),
        });
        if (hold) {
            myHold = {
                booking_id: hold._id,
                hold_expires_at: new Date(hold.createdAt.getTime() + SEAT_HOLD_DURATION_MS),
            };
        }
    }

    return { showtime_id: showtimeId, summary, seats, my_hold: myHold };
};

// 2. Ghế của một booking (màn hình chọn combo)
const getBookingSeats = async ({ bookingId, userId }) => {
    if (!isId(bookingId)) throw new AppError("Booking không hợp lệ", 400);

    const seats = await ShowtimeSeatRepository.findSeatsByBooking({ bookingId, userId });
    if (seats.length === 0) throw new AppError("Không tìm thấy ghế của booking", 404);

    return {
        seats,
        ticket_amount: seats.reduce((sum, seat) => sum + seat.price, 0),
    };
};

// 3. Tạo ghế cho suất chiếu từ Room (rows × seatsPerRow, vipRows)
const buildSeatDocs = (showtime, room) => {
    const vipRows = new Set(room.vipRows);
    const docs = [];

    for (let row = 1; row <= room.rows; row += 1) {
        const isVip = vipRows.has(row);
        for (let col = 1; col <= room.seatsPerRow; col += 1) {
            docs.push({
                showtimeId: showtime._id,
                roomId: room._id,
                seatId: new mongoose.Types.ObjectId(),
                seatNumber: `${rowLabel(row)}${col}`,
                seatType: isVip ? "vip" : "normal",
                seatRow: row,
                seatCol: col,
                price: isVip ? showtime.priceVip : showtime.priceNormal,
                status: "AVAILABLE",
                lockedBy: null,
                lockedUntil: null,
                bookingId: null,
            });
        }
    }
    return docs;
};

// Dùng session của transaction bên ngoài, không tự mở transaction mới
const createSeatsForShowtime = async ({ showtime, room, session }) => {
    const docs = buildSeatDocs(showtime, room);
    if (docs.length === 0) throw new AppError("Phòng chiếu chưa có ghế", 400);

    const result = await ShowtimeSeatRepository.upsertManyForShowtime(docs, session);
    return { created: result.upsertedCount, skipped: docs.length - result.upsertedCount };
};

// 4. Dọn ghế và booking hết hạn (cho cron job)
const releaseExpiredHolds = async () => {
    const cutoff = new Date(Date.now() - SEAT_HOLD_DURATION_MS - HOLD_GRACE_MS);
    const seatResult = await ShowtimeSeatRepository.releaseExpiredSeatsWithRefs();
    const bookingResult = await BookingRepository.cancelExpiredPendingBookings(cutoff);

    if (seatResult.refs.length > 0) emitSeatRefs(seatResult.refs, "AVAILABLE");

    return {
        releasedSeats: seatResult.modifiedCount,
        cancelledBookings: bookingResult.modifiedCount,
    };
};

const ShowtimeSeatService = {
    getSeatMap,
    getBookingSeats,
    createSeatsForShowtime,
    releaseExpiredHolds,
};

export default ShowtimeSeatService;