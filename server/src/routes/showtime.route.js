import { Router } from "express";
import { idParamsSchema } from "../validators/common.js";
import { optionalAuth, requireRole, verifyToken } from "../middlewares/auth.js";

import {
  cancelShowtime,
  createShowtime,
  getSeatMap,
  getShowtime,
  listShowtimes,
  updateShowtime,
} from "../controllers/showtime.controller.js";
import { seatMapLimiter } from "../middlewares/rateLimiter.js";
import { validate } from "../middlewares/validate.js";
import {
  createShowtimeSchema,
  listShowtimesQuerySchema,
  updateShowtimeSchema,
} from "../validators/showtime.validator.js";

const router = Router();
router.get("/", optionalAuth, validate(listShowtimesQuerySchema, "query"), listShowtimes);
router.get("/:id/seats", optionalAuth, seatMapLimiter, getSeatMap);
router.get("/:id", getShowtime);
router.post("/", verifyToken, requireRole("admin"), validate(createShowtimeSchema), createShowtime);
router.put("/:id", verifyToken, requireRole("admin"), validate(idParamsSchema, "params"), validate(updateShowtimeSchema), updateShowtime);
router.delete("/:id", verifyToken, requireRole("admin"), cancelShowtime);


export default router;