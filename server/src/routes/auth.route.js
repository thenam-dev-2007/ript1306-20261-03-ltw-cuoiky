import { Router } from "express";
import { loginLimiter, otpLimiter, refreshLimiter, registerLimiter } from "../middlewares/rateLimiter.js";
import {
  forgotPassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  resendOtp,
  resetPassword,
  verifyEmail,
  verifyResetOtp,
} from "../controllers/auth.controller.js";
import { verifyToken } from "../middlewares/auth.js";

const router = Router();

const requireTrustedOrigin = (req, res, next) => {
  const origin = req.get("origin");
  const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((allowedOrigin) => allowedOrigin.trim())
    .filter(Boolean);
  if (!origin || !allowedOrigins.includes(origin)) {
    return res.status(403).json({ message: "Origin không được phép" });
  }
  return next();
};

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/verify-email", otpLimiter, verifyEmail);
router.post("/resend-otp", otpLimiter, resendOtp);
router.post("/refresh", refreshLimiter, requireTrustedOrigin, refresh);
router.post("/logout", refreshLimiter, requireTrustedOrigin, verifyToken, logout);
router.post("/forgot-password", otpLimiter, forgotPassword);
router.post("/verify-reset-otp", otpLimiter, verifyResetOtp);
router.post("/reset-password", otpLimiter, resetPassword);
router.get("/me", verifyToken, getMe);

export default router;