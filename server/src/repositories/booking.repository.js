import Booking from "../models/booking.model.js";

const createBooking = async (data, session) => {
    const [created] = await Booking.create([data], { session });
    return created;
};

const findBookingForUser = ({ bookingId, userId, session }) => {
    return Booking.findOne({ _id: bookingId, userId }).session(session);
};

// Đếm booking PENDING còn trong thời gian giữ ghế của một user
const countActivePending = async ({ userId, since, session }) => {
    return Booking.countDocuments({
        userId,
        status: "PENDING",
        createdAt: { $gt: since },
    }).session(session);
};

// Các booking PENDING còn đang giữ ghế của user ở một suất chiếu
const findActivePendingByUserAndShowtime = ({ userId, showtimeId, since, session }) =>
    Booking.find({
        userId,
        showtimeId,
        status: "PENDING",
        createdAt: { $gt: since },
    })
        .sort({ createdAt: -1 })
        .session(session);

// Cập nhật combo / voucher / tổng tiền của booking PENDING
const updatePricing = async ({ bookingId, userId, fields, session }) => {
    return Booking.findOneAndUpdate(
        { _id: bookingId, userId, status: "PENDING" },
        { $set: fields },
        { new: true, session }
    );
};

// Xác nhận booking, đồng thời chốt lại số tiền cuối cùng
const confirmBooking = async (bookingId, finalFields, session) => {
    return Booking.updateOne(
        { _id: bookingId, status: "PENDING" },
        { $set: { status: "CONFIRMED", ...finalFields } },
        { session }
    );
};

const cancelPendingBooking = async ({ bookingId, userId, session }) => {
    return Booking.updateOne(
        { _id: bookingId, userId, status: "PENDING" },
        { $set: { status: "CANCELLED", cancelledAt: new Date() } },
        { session }
    );
};

const cancelConfirmedBooking = async ({ bookingId, userId, session }) => {
    return Booking.updateOne(
        { _id: bookingId, userId, status: "CONFIRMED" },
        { $set: { status: "CANCELLED", cancelledAt: new Date() } },
        { session }
    );
};

// Hủy các booking PENDING đã quá thời gian giữ ghế
const cancelExpiredPendingBookings = async (createdBefore) => {
    return Booking.updateMany(
        { status: "PENDING", createdAt: { $lte: createdBefore } },
        { $set: { status: "CANCELLED", cancelledAt: new Date() } }
    );
};

// Các đơn còn hiệu lực của một suất chiếu (dùng khi hủy suất)
const findActiveByShowtime = async (showtimeId, session) => {
    return Booking.find({
        showtimeId,
        status: { $in: ["PENDING", "CONFIRMED"] },
    })
        .select("_id status voucherId")
        .session(session);
};

// Hủy hàng loạt đơn theo danh sách ID
const cancelManyByIds = async (bookingIds, session) => {
    return Booking.updateMany(
        { _id: { $in: bookingIds }, status: { $in: ["PENDING", "CONFIRMED"] } },
        { $set: { status: "CANCELLED", cancelledAt: new Date() } },
        { session }
    );
};

// Cập nhật tiền của đơn đã xác nhận (khi hủy bớt vé lẻ)
const updateConfirmedPricing = async ({ bookingId, userId, fields, session }) => {
    return Booking.updateOne(
        { _id: bookingId, userId, status: "CONFIRMED" },
        { $set: fields },
        { session }
    );
};

const BookingRepository = {
    createBooking,
    findBookingForUser,
    countActivePending,
    findActivePendingByUserAndShowtime,
    updatePricing,
    confirmBooking,
    cancelPendingBooking,
    cancelConfirmedBooking,
    cancelExpiredPendingBookings,
    findActiveByShowtime,
    cancelManyByIds,
    updateConfirmedPricing,
};

export default BookingRepository;