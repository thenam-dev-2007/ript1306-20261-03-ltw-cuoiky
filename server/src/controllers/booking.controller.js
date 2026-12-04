import BookingService from "../services/booking.service.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";

// Express 5 tự chuyển lỗi của handler async sang errorHandler, không cần try/catch
const ctx = (req) => ({ bookingId: req.params.bookingId, userId: req.user._id });

const syncSeats = async (req, res) => {
    const { showtimeId, seatIds } = req.body ?? {};
    const result = await BookingService.syncSeats({
        userId: req.user._id,
        showtimeId,
        seatIds,
    });
    return res.status(200).json({
        success: true,
        message: result.message,
        data: result.booking, // null khi đã bỏ chọn hết
        hold_expires_at: result.hold_expires_at,
        seat_ids: result.seat_ids,
    });
};

const getBookingSeats = async (req, res) => {
    const data = await ShowtimeSeatService.getBookingSeats(ctx(req));
    return res.status(200).json({ success: true, data });
};

const getBooking = async (req, res) => {
    const result = await BookingService.getBooking(ctx(req));
    return res.status(200).json({
        success: true,
        data: result.booking,
        hold_expires_at: result.hold_expires_at,
    });
};

const setCombos = async (req, res) => {
    const result = await BookingService.setCombos({ ...ctx(req), items: req.body?.combos });
    return res.status(200).json(result);
};

const applyVoucher = async (req, res) => {
    const result = await BookingService.applyVoucher({ ...ctx(req), code: req.body?.code });
    return res.status(200).json(result);
};

const removeVoucher = async (req, res) => {
    const result = await BookingService.removeVoucher(ctx(req));
    return res.status(200).json(result);
};

const confirmBooking = async (req, res) => {
    const result = await BookingService.confirmBooking({ ...ctx(req), recipient: req.body });
    return res.status(200).json(result);
};

const cancelBooking = async (req, res) => {
    const result = await BookingService.cancelBooking(ctx(req));
    return res.status(200).json(result);
};

const getMyTickets = async (req, res) => {
    const result = await BookingService.getMyTickets({
        userId: req.user._id,
        page: req.query.page,
        limit: req.query.limit,
    });
    return res.status(200).json({ success: true, ...result });
};

// :id ở route này là BOOKING id
const cancelMyTickets = async (req, res) => {
    const result = await BookingService.cancelBooking({
        bookingId: req.params.id,
        userId: req.user._id,
    });
    return res.status(200).json(result);
};

const BookingController = {
    syncSeats,
    getBookingSeats,
    getBooking,
    setCombos,
    applyVoucher,
    removeVoucher,
    confirmBooking,
    cancelBooking,
    getMyTickets,
    cancelMyTickets,
};

export default BookingController;