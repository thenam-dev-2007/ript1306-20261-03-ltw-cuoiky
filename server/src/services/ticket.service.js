import mongoose from "mongoose";
import TicketRepository from "../repositories/ticket.repository.js";
import AppError from "../utils/AppError.js";
import BookingRepository from "../repositories/booking.repository.js";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import VoucherService from "./voucher.service.js";
import VoucherRepository from "../repositories/voucher.repository.js";
import { calculateDiscount, calculateTotals } from "../utils/pricing.js";
import { emitSeatRefs } from "../config/socket.js";
import { CANCEL_BEFORE_SHOWTIME_MS } from "../config/booking.js";

const TICKET_STATUSES = ["valid", "used", "cancelled"];
const MAX_LIMIT = 50;
const TICKET_CODE_REGEX = /^[A-F0-9]{24}$/; // crypto.randomBytes(12).toString("hex")
const CHECK_IN_METHODS = ["qr", "code"];
const CANCEL_CUTOFF_HOURS = CANCEL_BEFORE_SHOWTIME_MS / (60 * 60 * 1000);

// Vé của một booking (màn hình sau khi xác nhận)
const getBookingTickets = async ({ bookingId, userId }) => {
    if (!mongoose.isValidObjectId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }
    const tickets = await TicketRepository.findByBooking({ bookingId, userId });
    if (tickets.length === 0) throw new AppError("Không tìm thấy vé của booking", 404);
    return { tickets, total: tickets.length };
};

// "Vé của tôi", có phân trang và lọc theo trạng thái
const getMyTickets = async ({ userId, status, page = 1, limit = 10 }) => {
    if (status && !TICKET_STATUSES.includes(status)) {
        throw new AppError("Trạng thái vé không hợp lệ", 400);
    }
    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(limit, 10) || 10));

    const { items, total } = await TicketRepository.findByUser({
        userId,
        status,
        skip: (pageNum - 1) * limitNum,
        limit: limitNum,
    });

    return {
        tickets: items,
        pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.ceil(total / limitNum),
        },
    };
};

const getTicket = async ({ ticketId, userId }) => {
    if (!mongoose.isValidObjectId(ticketId)) {
        throw new AppError("Vé không hợp lệ", 400);
    }
    const ticket = await TicketRepository.findOneByIdAndUser({ ticketId, userId });
    if (!ticket) throw new AppError("Không tìm thấy vé", 404);
    return ticket;
};

const assertAdmin = (actor) => {
    if (!actor || actor.role !== "admin") {
        throw new AppError("Bạn không có quyền soát vé", 403);
    }
};

// Dùng chung cho cả QR và nhập tay: chuẩn hóa rồi kiểm tra định dạng
const normalizeTicketCode = (raw) => {
    if (typeof raw !== "string") throw new AppError("Mã vé không hợp lệ", 400);
    const code = raw.trim().toUpperCase();
    if (!TICKET_CODE_REGEX.test(code)) throw new AppError("Mã vé không hợp lệ", 400);
    return code;
};

// Lý do vé không vào cổng được. Mã trạng thái này cũng là thứ FE dùng để hiển thị
const VERIFY_MESSAGES = {
    used: "Vé đã được check-in",
    cancelled: "Vé đã bị hủy",
    showtime_cancelled: "Suất chiếu đã bị hủy",
    ended: "Suất chiếu đã kết thúc",
};

// Trả về mã trạng thái không hợp lệ, hoặc null nếu vé hợp lệ
const getVerifyIssue = (ticket) => {
    if (ticket.status === "used") return "used";
    if (ticket.status === "cancelled") return "cancelled";

    const showtime = ticket.showtimeId;
    if (!showtime || showtime.status === "cancelled") return "showtime_cancelled";
    if (new Date(showtime.endTime) <= new Date()) return "ended";
    return null;
};

// Chỉ trả thông tin cần cho nhân viên, không lộ dữ liệu cá nhân của khách
const toVerifyView = (ticket) => ({
    ticketCode: ticket.ticketCode,
    status: ticket.status,
    seatLabel: ticket.seatLabel,
    seatType: ticket.seatType,
    usedAt: ticket.usedAt,
    checkInMethod: ticket.checkInMethod ?? null,
    checkedInBy: ticket.usedBy?.name ?? null,
    movie: ticket.showtimeId?.movieId?.title ?? null,
    room: ticket.showtimeId?.roomId?.name ?? null,
    startTime: ticket.showtimeId?.startTime ?? null,
    endTime: ticket.showtimeId?.endTime ?? null,
});

// Bước 1: tra cứu, không thay đổi dữ liệu
const lookupTicket = async ({ actor, ticketCode }) => {
    assertAdmin(actor);
    const code = normalizeTicketCode(ticketCode);

    const ticket = await TicketRepository.findByCode(code);
    if (!ticket) throw new AppError("Không tìm thấy vé", 404);

    const issue = getVerifyIssue(ticket);
    return {
        valid: issue === null,
        state: issue ?? "valid",
        reason: issue ? VERIFY_MESSAGES[issue] : null,
        ticket: toVerifyView(ticket),
    };
};

// Bước 2: xác nhận cho vào rạp (valid -> used, chỉ thành công đúng một lần)
const verifyTicket = async ({ actor, ticketCode, method = "code" }) => {
    assertAdmin(actor);
    if (!CHECK_IN_METHODS.includes(method)) {
        throw new AppError("Phương thức soát vé không hợp lệ", 400);
    }
    const code = normalizeTicketCode(ticketCode);

    const ticket = await TicketRepository.findByCode(code);
    if (!ticket) throw new AppError("Không tìm thấy vé", 404);

    const issue = getVerifyIssue(ticket);
    if (issue) throw new AppError(VERIFY_MESSAGES[issue], 409);

    const updated = await TicketRepository.markUsed({
        ticketId: ticket._id,
        usedBy: actor._id,
        method,
    });
    // Có người khác vừa soát cùng lúc (hai máy quét cùng một vé)
    if (!updated) throw new AppError(VERIFY_MESSAGES.used, 409);

    const fresh = await TicketRepository.findByCode(code);
    return {
        success: true,
        message: "Check-in thành công",
        ticket: toVerifyView(fresh),
    };
};

const cancelTicket = async ({ ticketId, userId }) => {
    if (!mongoose.isValidObjectId(ticketId)) {
        throw new AppError("Vé không hợp lệ", 400);
    }

    const session = await mongoose.startSession();
    let bookingCancelled = false;
    let voucherRemoved = false;
    let seatRef = null;

    try {
        await session.withTransaction(async () => {
            // withTransaction có thể chạy lại callback
            bookingCancelled = false;
            voucherRemoved = false;
            seatRef = null;

            const ticket = await TicketRepository.findForCancel({ ticketId, userId, session });
            if (!ticket) throw new AppError("Không tìm thấy vé", 404);
            if (ticket.status === "used") throw new AppError("Vé đã được sử dụng, không thể hủy", 409);
            if (ticket.status === "cancelled") throw new AppError("Vé đã được hủy trước đó", 409);

            // Quy tắc hủy trước giờ chiếu: tính theo giờ chiếu trong DB, không tin client
            const showtime = await ShowtimeRepository.findById(ticket.showtimeId, session);
            if (!showtime) throw new AppError("Không tìm thấy suất chiếu", 404);

            const msUntilStart = showtime.startTime.getTime() - Date.now();
            if (msUntilStart < CANCEL_BEFORE_SHOWTIME_MS) {
                throw new AppError(
                    `Chỉ được hủy vé trước giờ chiếu ít nhất ${CANCEL_CUTOFF_HOURS} giờ`,
                    409
                );
            }

            const booking = await BookingRepository.findBookingForUser({
                bookingId: ticket.bookingId,
                userId,
                session,
            });
            if (!booking || booking.status !== "CONFIRMED") {
                throw new AppError("Đơn đặt vé không còn hiệu lực", 409);
            }

            // 1. Hủy vé (atomic, chỉ khi còn valid)
            const cancelled = await TicketRepository.cancelValidById(ticket._id, session);
            if (cancelled.modifiedCount !== 1) {
                throw new AppError("Không thể hủy vé, vui lòng thử lại", 409);
            }

            // 2. Trả ghế về trống (lấy ref trước để emit realtime sau khi commit)
            seatRef = await ShowtimeSeatRepository.findSeatRefById(ticket.showtimeSeatId, session);
            const released = await ShowtimeSeatRepository.releaseBookedSeat({
                showtimeSeatId: ticket.showtimeSeatId,
                bookingId: ticket.bookingId,
                session,
            });
            if (released.modifiedCount !== 1) {
                throw new AppError("Không thể trả ghế, vui lòng thử lại", 409);
            }

            // 3a. Hủy hết vé của booking thì hủy luôn booking và hoàn lượt voucher
            const remaining = await TicketRepository.countActiveByBooking(ticket.bookingId, session);
            if (remaining === 0) {
                const result = await BookingRepository.cancelConfirmedBooking({
                    bookingId: ticket.bookingId,
                    userId,
                    session,
                });
                if (result.modifiedCount !== 1) {
                    throw new AppError("Đơn đặt vé đã thay đổi, vui lòng thử lại", 409);
                }
                await VoucherService.refundUsages([ticket.bookingId], session);
                bookingCancelled = true;
                return;
            }

            // 3b. Còn vé khác: tính lại tiền vé, mức giảm và tổng tiền của booking
            // ticket.price là giá ghế gốc; max(0, ...) phòng dữ liệu cũ đã migrate lệch tiền
            const ticketAmount = Math.max(0, booking.ticketAmount - ticket.price);
            const subtotal = ticketAmount + booking.comboAmount;

            let voucherFields = { voucherId: booking.voucherId, voucherCode: booking.voucherCode };
            let discountAmount = 0;

            if (booking.voucherId) {
                const voucher = await VoucherRepository.findById(booking.voucherId, session);
                // Voucher đã được dùng hợp lệ lúc xác nhận nên chỉ kiểm tra lại mức đơn tối thiểu
                // (không kiểm tra hạn dùng/lượt dùng, vì lúc này chính đơn này đang giữ lượt đó)
                if (voucher && subtotal >= voucher.minOrderAmount) {
                    discountAmount = calculateDiscount(voucher, subtotal);
                } else {
                    voucherFields = { voucherId: null, voucherCode: null };
                    voucherRemoved = true;
                    await VoucherService.refundUsages([booking._id], session);
                }
            }

            const totals = calculateTotals({
                ticketAmount,
                comboAmount: booking.comboAmount,
                discountAmount,
            });

            const updated = await BookingRepository.updateConfirmedPricing({
                bookingId: booking._id,
                userId,
                fields: { ticketAmount, ...voucherFields, ...totals },
                session,
            });
            if (updated.matchedCount !== 1) {
                throw new AppError("Đơn đặt vé đã thay đổi, vui lòng thử lại", 409);
            }
        });

        // Emit SAU khi transaction commit
        if (seatRef) emitSeatRefs([seatRef], "AVAILABLE");

        let message = "Hủy vé thành công";
        if (bookingCancelled) {
            message = "Đã hủy vé. Đơn đặt vé không còn vé nào nên đã được hủy";
        } else if (voucherRemoved) {
            message = "Hủy vé thành công. Đơn không còn đủ điều kiện dùng voucher nên voucher đã được gỡ và hoàn lượt sử dụng";
        }

        return { success: true, message, bookingCancelled, voucherRemoved };
    } finally {
        await session.endSession();
    }
};

const TicketService = { getBookingTickets, getMyTickets, getTicket, lookupTicket, verifyTicket, cancelTicket };

export default TicketService;