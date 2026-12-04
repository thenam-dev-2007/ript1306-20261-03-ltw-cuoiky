import express from "express";
import BookingController from "../controllers/booking.controller.js";
import TicketController from "../controllers/ticket.controller.js";
import { verifyToken, requireCustomer } from "../middlewares/auth.js";
import { bookingLimiter, seatHoldLimiter } from "../middlewares/rateLimiter.js";
import { validate } from "../middlewares/validate.js";
import { idParamsSchema } from "../validators/common.js";
import {
    applyVoucherSchema,
    bookingIdParamsSchema,
    confirmBookingSchema,
    holdSeatsSchema,
    setCombosSchema,
} from "../validators/booking.validator.js";

const router = express.Router();

// verifyToken PHẢI đứng trước limiter thì limiter mới key theo user
router.use(verifyToken, bookingLimiter, requireCustomer);

const bookingParams = validate(bookingIdParamsSchema, "params");

router.get("/my-tickets", BookingController.getMyTickets);
router.delete("/my-tickets/:id", validate(idParamsSchema, "params"), BookingController.cancelMyTickets);
router.get("/:bookingId", bookingParams, BookingController.getBooking);
router.put("/hold", seatHoldLimiter, validate(holdSeatsSchema), BookingController.syncSeats);
router.get("/:bookingId/seats", bookingParams, BookingController.getBookingSeats);
router.put("/:bookingId/combos", bookingParams, validate(setCombosSchema), BookingController.setCombos);
router.post("/:bookingId/voucher", bookingParams, validate(applyVoucherSchema), BookingController.applyVoucher);
router.delete("/:bookingId/voucher", bookingParams, BookingController.removeVoucher);
router.post("/:bookingId/confirm", bookingParams, validate(confirmBookingSchema), BookingController.confirmBooking);
router.post("/:bookingId/cancel", bookingParams, BookingController.cancelBooking);
router.get("/:bookingId/tickets", bookingParams, TicketController.getBookingTickets);

export default router;