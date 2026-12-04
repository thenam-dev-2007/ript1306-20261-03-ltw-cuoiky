import TicketService from "../services/ticket.service.js";

const getBookingTickets = async (req, res, next) => {
    try {
        const data = await TicketService.getBookingTickets({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const getMyTickets = async (req, res, next) => {
    try {
        const { status, page, limit } = req.query;
        const data = await TicketService.getMyTickets({
            userId: req.user._id,
            status,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const getTicket = async (req, res, next) => {
    try {
        const data = await TicketService.getTicket({
            ticketId: req.params.ticketId,
            userId: req.user._id,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const lookupTicket = async (req, res, next) => {
    try {
        const data = await TicketService.lookupTicket({
            actor: req.user,
            ticketCode: req.params.ticketCode,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const verifyTicket = async (req, res, next) => {
    try {
        const result = await TicketService.verifyTicket({
            actor: req.user,
            ticketCode: req.params.ticketCode,
            method: req.body?.method, // "qr" | "code"
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const cancelTicket = async (req, res, next) => {
    try {
        const result = await TicketService.cancelTicket({
            ticketId: req.params.ticketId,
            userId: req.user._id,
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const TicketController = { getBookingTickets, getMyTickets, getTicket, lookupTicket, verifyTicket, cancelTicket };

export default TicketController;