import jwt from "jsonwebtoken";
import * as authService from "../services/auth.service.js";
import * as otpService from "../services/otp.service.js";
import * as tokenService from "../services/token.service.js";
import { AuthServiceError } from "../utils/auth.js";

const refreshCookieName = "refreshToken";
const getRefreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = (process.env.REFRESH_COOKIE_SAME_SITE || (isProduction ? "none" : "lax"))
    .toLowerCase();
  return {
    httpOnly: true,
    secure: isProduction || sameSite === "none",
    sameSite,
    path: "/api/auth",
  };
};

const setRefreshCookie = (res, token) => {
  const { exp } = jwt.decode(token);
  res.cookie(refreshCookieName, token, {
    ...getRefreshCookieOptions(),
    maxAge: Math.max(exp * 1000 - Date.now(), 0),
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(refreshCookieName, getRefreshCookieOptions());
};

const handle = (action) => async (req, res, next) => {
  try {
    return await action(req, res);
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return res.status(error.status).json({ message: error.message });
    }
    return next(error);
  }
};

const register = handle(async (req, res) => {
  const { user, verificationRequired } = await authService.register(req.body);
  return res.status(201).json({
    message: verificationRequired
      ? "Đăng ký thành công, vui lòng kiểm tra email để xác thực tài khoản"
      : "Đăng ký thành công",
    verificationRequired,
    user,
  });
});

const login = handle(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.login(req.body);
  setRefreshCookie(res, refreshToken);
  return res.status(200).json({
    message: "Đăng nhập thành công",
    accessToken,
    tokenType: "Bearer",
    user,
  });
});

const refresh = handle(async (req, res) => {
  const { accessToken, refreshToken, user } = await tokenService.refresh(
    { refreshToken: req.cookies?.[refreshCookieName] },
    req.headers?.authorization,
  );
  setRefreshCookie(res, refreshToken);
  return res.status(200).json({ accessToken, tokenType: "Bearer", user });
});

const logout = handle(async (req, res) => {
  await tokenService.logout(
    { refreshToken: req.cookies?.[refreshCookieName] },
    req.user,
  );
  clearRefreshCookie(res);
  return res.status(200).json({ message: "Đăng xuất thành công" });
});

const getMe = handle(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  return res.status(200).json({ user });
});

const verifyEmail = handle(async (req, res) => {
  const { alreadyVerified } = await otpService.verifyEmail(req.body);
  return res.status(200).json({
    message: alreadyVerified ? "Email đã được xác thực" : "Xác thực email thành công",
  });
});

const resendOtp = handle(async (req, res) => {
  const result = await otpService.resendOtp(req.body);
  if (result === "cooldown") {
    return res.status(429).json({ message: "Vui lòng đợi trước khi yêu cầu gửi lại OTP" });
  }
  if (result === "disabled") {
    return res.status(200).json({ message: "Tính năng xác thực email hiện không được bật" });
  }
  if (result === "not-needed") {
    return res.status(200).json({ message: "Nếu tài khoản cần xác thực, OTP sẽ được gửi đến email" });
  }
  return res.status(200).json({ message: "OTP xác thực đã được gửi" });
});

const forgotPassword = handle(async (req, res) => {
  const result = await otpService.forgotPassword(req.body);
  if (result === "cooldown") {
    return res.status(429).json({ message: "Vui lòng đợi trước khi yêu cầu mã đặt lại mật khẩu mới" });
  }
  return res.status(200).json({
    message: "Nếu email thuộc tài khoản hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi",
  });
});

const verifyResetOtp = handle(async (req, res) => {
  await otpService.verifyResetOtp(req.body);
  return res.status(200).json({ message: "Xác thực OTP đặt lại mật khẩu thành công" });
});

const resetPassword = handle(async (req, res) => {
  await otpService.resetPassword(req.body);
  return res.status(200).json({ message: "Đặt lại mật khẩu thành công, vui lòng đăng nhập lại" });
});

export {
  register,
  login,
  refresh,
  logout,
  getMe,
  verifyEmail,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};

