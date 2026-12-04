import Ticket from "../models/ticket.model.js";

const createMany = async (docs, session) => Ticket.insertMany(docs, { session });

// Hủy các vé còn hiệu lực của các đơn (vé đã dùng giữ nguyên)
const cancelValidByBookingIds = async (bookingIds, session) => {
    return Ticket.updateMany(
        { bookingId: { $in: bookingIds }, status: "valid" },
        { $set: { status: "cancelled", cancelledAt: new Date() } },
        { session }
    );
};

// Thông tin hiển thị trên vé: phim, phòng, giờ chiếu
const showtimePopulate = {
    path: "showtimeId",
    select: "movieId roomId startTime endTime status",
    populate: [
        { path: "movieId", select: "title posterUrl duration" },
        { path: "roomId", select: "name" },
    ],
};

const findByBooking = async ({ bookingId, userId }) => {
    return Ticket.find({ bookingId, userId })
        .populate(showtimePopulate)
        .sort({ seatLabel: 1 })
        .lean();
};

const findByUser = async ({ userId, status, skip, limit }) => {
    const filter = { userId, ...(status ? { status } : {}) };
    const [items, total] = await Promise.all([
        Ticket.find(filter)
            .populate(showtimePopulate)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Ticket.countDocuments(filter),
    ]);
    return { items, total };
};

const findOneByIdAndUser = async ({ ticketId, userId }) => {
    return Ticket.findOne({ _id: ticketId, userId }).populate(showtimePopulate).lean();
};

const findByCode = async (ticketCode) => {
    return Ticket.findOne({ ticketCode })
        .populate(showtimePopulate)
        .populate({ path: "usedBy", select: "name" })
        .lean();
};

// Soát vé : chỉ đổi valid -> used một lần duy nhất, ghi lại người soát
const markUsed = async ({ ticketId, usedBy, method }) => {
    return Ticket.findOneAndUpdate(
        { _id: ticketId, status: "valid" },
        { $set: { status: "used", usedAt: new Date(), usedBy, checkInMethod: method } },
        { new: true }
    );
};

// Lấy vé (kèm session) để kiểm tra trước khi hủy
const findForCancel = async ({ ticketId, userId, session }) => {
    return Ticket.findOne({ _id: ticketId, userId }).session(session);
};

// Chỉ hủy khi vé còn valid, nên 2 request cùng lúc thì chỉ 1 request thành công
const cancelValidById = async (ticketId, session) => {
    return Ticket.updateOne(
        { _id: ticketId, status: "valid" },
        { $set: { status: "cancelled", cancelledAt: new Date() } },
        { session }
    );
};

// Số vé còn hiệu lực (valid hoặc used) của booking
const countActiveByBooking = async (bookingId, session) => {
    return Ticket.countDocuments({
        bookingId,
        status: { $in: ["valid", "used"] },
    }).session(session);
};

// Số vé đã soát của booking (đã vào rạp thì không được hủy cả đơn)
const countUsedByBooking = async (bookingId, session) => {
    return Ticket.countDocuments({ bookingId, status: "used" }).session(session);
};

const listForUser = async ({ userId, page, limit }) => {
    const filter = { userId };
    const [tickets, total] = await Promise.all([
        Ticket.find(filter)
            .populate({
                path: "bookingId",
                select: "status totalAmount discountAmount voucherCode combos customerName customerContact",
            })
            .populate(showtimePopulate)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Ticket.countDocuments(filter),
    ]);
    return { tickets, total };
};

export default {
    createMany,
    cancelValidByBookingIds,
    findByBooking,
    findByUser,
    findOneByIdAndUser,
    findByCode,
    markUsed,
    findForCancel,
    cancelValidById,
    countActiveByBooking,
    countUsedByBooking,
    listForUser,
};