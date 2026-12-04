import { Router } from "express";
import {
  createVoucher,
  deleteVoucher,
  listVouchers,
  updateVoucher,
  validateVoucher,
  listAvailableVouchers,
} from "../controllers/voucher.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.js";

const router = Router();

router.post("/validate", verifyToken, validateVoucher);
router.get("/available", verifyToken, listAvailableVouchers);
router.get("/", verifyToken, requireRole("admin"), listVouchers);
router.post("/", verifyToken, requireRole("admin"), createVoucher);
router.put("/:id", verifyToken, requireRole("admin"), updateVoucher);
router.delete("/:id", verifyToken, requireRole("admin"), deleteVoucher);

export default router;
