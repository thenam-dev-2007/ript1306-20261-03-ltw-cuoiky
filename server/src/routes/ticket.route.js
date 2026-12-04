import express from "express";
import TicketController from "../controllers/ticket.controller.js";
import { verifyToken, requireRole, requireCustomer } from "../middlewares/auth.js";

const router = express.Router();

router.use(verifyToken);

router.get("/me", requireCustomer, TicketController.getMyTickets);
router.get("/verify/:ticketCode", requireRole("admin"), TicketController.lookupTicket);
router.patch("/verify/:ticketCode", requireRole("admin"), TicketController.verifyTicket);
router.get("/:ticketId", TicketController.getTicket);
router.patch("/:ticketId/cancel", requireCustomer, TicketController.cancelTicket);

export default router;