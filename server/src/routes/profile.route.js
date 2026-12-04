import { Router } from "express";
import { changePassword, getProfile, updateProfile } from "../controllers/profile.controller.js";
import { verifyToken } from "../middlewares/auth.js";
import { authLimiter } from "../middlewares/rateLimiter.js";

const router = Router();

router.use(verifyToken); // cả khách và admin đều dùng được

router.get("/", getProfile);
router.patch("/", updateProfile);
router.patch("/password", authLimiter, changePassword);

export default router;