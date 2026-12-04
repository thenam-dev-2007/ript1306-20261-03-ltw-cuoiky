import showtimeSeat from "../models/showtimeSeat.model.js";
import { SEAT_HOLD_DURATION_MS } from "../config/booking.js";

// Trạng thái ghế sau khi được nhả
const RELEASED = { status: "AVAILABLE", lockedBy: null, lockedUntil: null, bookingId: null };

/* ---------- Đọc ---------- */

const findSeatsForHold = ({ showtimeId, seatIds, session }) =>
    showtimeSeat.find({ showtimeId, seatId: { $in: seatIds } }).session(session);

const findSeatsByShowtime = (showtimeId) =>
    showtimeSeat
        .find({ showtimeId })
        .select("seatId seatNumber seatType seatRow seatCol price status lockedBy lockedUntil")
        .lean();

// lockedBy dùng để kiểm tra quyền sở hữu
const findSeatsByBooking = ({ bookingId, userId }) =>
    showtimeSeat
        .find({ bookingId, lockedBy: userId })
        .select("seatId seatNumber seatType price status lockedUntil")
        .lean();

// Ghế đã BOOKED của booking, dùng để tạo vé
const findBookedSeatsByBooking = ({ bookingId, userId, session }) =>
    showtimeSeat
        .find({ bookingId, lockedBy: userId, status: "BOOKED" })
        .session(session)
        .lean();

const countSeatsByBooking = (bookingId, session) =>
    showtimeSeat.countDocuments({ bookingId }).session(session);

const countHeldSeatsByBooking = ({ bookingId, userId, session }) =>
    showtimeSeat
        .countDocuments({
            bookingId,
            lockedBy: userId,
            status: "LOCKED",
            lockedUntil: { $gt: new Date() },
        })
        .session(session);

// Ghế trong danh sách mà KHÔNG thuộc booking này (tức người khác đã lấy)
const findConflictSeats = ({ showtimeId, seatIds, bookingId, session }) =>
    showtimeSeat
        .find({ showtimeId, seatId: { $in: seatIds }, bookingId: { $ne: bookingId } })
        .select("seatId seatNumber")
        .session(session)
        .lean();

// Dùng để emit realtime
const findSeatRefById = (showtimeSeatId, session) =>
    showtimeSeat.findById(showtimeSeatId).select("seatId showtimeId").session(session).lean();

const findSeatRefsByBooking = (bookingId, session) =>
    showtimeSeat.find({ bookingId }).select("seatId showtimeId").session(session).lean();

/* ---------- Ghi ---------- */

// Khóa theo seatNumber vì ghế được sinh từ Room (seatId chỉ là id mới)
const upsertManyForShowtime = (docs, session) => {
    const ops = docs.map((doc) => ({
        updateOne: {
            filter: { showtimeId: doc.showtimeId, seatNumber: doc.seatNumber },
            update: { $setOnInsert: doc },
            upsert: true,
        },
    }));
    return showtimeSeat.bulkWrite(ops, { session });
};

// Đổi giá cho ghế còn trống (ghế đã giữ/đã bán giữ nguyên giá)
const updatePriceByType = ({ showtimeId, seatType, price, session }) =>
    showtimeSeat.updateMany(
        { showtimeId, seatType, status: "AVAILABLE" },
        { $set: { price } },
        { session }
    );

// Hủy toàn bộ ghế khi hủy suất chiếu (giữ bookingId để tra cứu)
const cancelByShowtime = (showtimeId, session) =>
    showtimeSeat.updateMany(
        { showtimeId },
        { $set: { status: "CANCELLED", lockedBy: null, lockedUntil: null } },
        { session }
    );

// Xóa toàn bộ ghế của suất (dùng khi đổi phòng và chưa có đơn nào)
const deleteByShowtime = (showtimeId, session) => showtimeSeat.deleteMany({ showtimeId }, { session });

// Atomic Update: giữ nhiều ghế. lockedUntil = hạn của booking (không gia hạn khi thêm ghế)
const lockSeats = ({ showtimeId, seatIds, userId, bookingId, lockedUntil, session }) => {
    const now = new Date();
    return showtimeSeat.updateMany(
        {
            showtimeId,
            seatId: { $in: seatIds },
            $or: [
                { status: "AVAILABLE" },
                { status: "LOCKED", lockedUntil: { $lte: now } },
            ],
        },
        {
            $set: {
                status: "LOCKED",
                lockedBy: userId,
                lockedUntil: lockedUntil ?? new Date(now.getTime() + SEAT_HOLD_DURATION_MS),
                bookingId,
            },
        },
        { session }
    );
};

// Ghế đang gắn với booking (dùng khi đồng bộ lựa chọn ghế)
const findSeatsOfBooking = (bookingId, session) =>
    showtimeSeat.find({ bookingId }).select("seatId price").session(session).lean();

// Nhả một số ghế của booking (bỏ chọn)
const releaseSeatsByIds = ({ bookingId, seatIds, session }) =>
    showtimeSeat.updateMany(
        { bookingId, seatId: { $in: seatIds }, status: "LOCKED" },
        { $set: RELEASED },
        { session }
    );

const confirmSeats = ({ bookingId, userId, session }) =>
    showtimeSeat.updateMany(
        {
            bookingId,
            lockedBy: userId,
            status: "LOCKED",
            lockedUntil: { $gt: new Date() },
        },
        { $set: { status: "BOOKED", lockedUntil: null } },
        { session }
    );

const releaseSeats = (bookingId, session) =>
    showtimeSeat.updateMany({ bookingId, status: "LOCKED" }, { $set: RELEASED }, { session });

const releaseBookedSeats = (bookingId, session) =>
    showtimeSeat.updateMany({ bookingId, status: "BOOKED" }, { $set: RELEASED }, { session });

// Trả ghế đã BOOKED về trống khi hủy vé lẻ
const releaseBookedSeat = ({ showtimeSeatId, bookingId, session }) =>
    showtimeSeat.updateOne(
        { _id: showtimeSeatId, bookingId, status: "BOOKED" },
        { $set: RELEASED },
        { session }
    );

// Nhả ghế hết hạn và trả về danh sách ghế đã nhả để emit realtime
const releaseExpiredSeatsWithRefs = async () => {
    const now = new Date();
    const expired = await showtimeSeat
        .find({ status: "LOCKED", lockedUntil: { $lte: now } })
        .select("_id seatId showtimeId")
        .lean();
    if (expired.length === 0) return { modifiedCount: 0, refs: [] };

    const ids = expired.map((seat) => seat._id);
    const result = await showtimeSeat.updateMany(
        { _id: { $in: ids }, status: "LOCKED", lockedUntil: { $lte: now } },
        { $set: RELEASED }
    );

    // Nếu có ghế vừa bị người khác giữ lại giữa hai bước, chỉ emit ghế thật sự đã trống
    const refs = result.modifiedCount === expired.length
        ? expired
        : await showtimeSeat
            .find({ _id: { $in: ids }, status: "AVAILABLE" })
            .select("_id seatId showtimeId")
            .lean();

    return { modifiedCount: result.modifiedCount, refs };
};

export default {
    findSeatsForHold,
    findSeatsByShowtime,
    findSeatsByBooking,
    findBookedSeatsByBooking,
    countSeatsByBooking,
    countHeldSeatsByBooking,
    findConflictSeats,
    findSeatRefById,
    findSeatRefsByBooking,
    upsertManyForShowtime,
    updatePriceByType,
    cancelByShowtime,
    deleteByShowtime,
    lockSeats,
    confirmSeats,
    releaseSeats,
    releaseBookedSeats,
    releaseBookedSeat,
    releaseExpiredSeatsWithRefs,
    releaseSeatsByIds,
    findSeatsOfBooking,
};