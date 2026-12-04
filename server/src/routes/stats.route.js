import { Router } from "express";
import { getRevenue } from "../controllers/stats.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { revenueQuerySchema } from "../validators/stats.validator.js";

const router = Router();

// Thứ tự: xác thực -> phân quyền admin -> kiểm tra tham số -> xử lý
router.get("/revenue", verifyToken, requireRole("admin"), validate(revenueQuerySchema, "query"), getRevenue);

export default router;