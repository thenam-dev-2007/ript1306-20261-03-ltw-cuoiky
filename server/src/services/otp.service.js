import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  findUserByEmail,
  revokeRefreshTokens,
  saveUser,
  withTransaction,
} from "../repositories/auth.repository.js";
import { EmailDeliveryError, sendOtpEmail } from "./email.service.js";
import {
  AuthServiceError,
  otpPattern,
  requireEmail,
  requestBody,
} from "../utils/auth.js";

const otpLifetimeMs = 6 * 60 * 1000;
const otpResendDelayMs = 60 * 1000;
const otpLockMs = 15 * 60 * 1000;
const emailVerificationEnabled = () =>
  process.env.EMAIL_VERIFICATION_ENABLED === "true";
const hashOtp = (otp) => createHash("sha256").update(otp).digest("hex");
const makeOtp = () => String(randomInt(100000, 1000000));

const validOtp = (otp, storedHash) => {
  if (
    typeof otp !== "string" ||
    !otpPattern.test(otp) ||
    typeof storedHash !== "string"
  ) {
    return false;
  }
  const inputHash = Buffer.from(hashOtp(otp), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");
  return (
    inputHash.length === expectedHash.length &&
    timingSafeEqual(inputHash, expectedHash)
  );
};

const recordInvalidOtp = async (user, prefix) => {
  const attemptsField = `${prefix}OTPAttempts`;
  const lockedField = `${prefix}OTPLockedUntil`;
  user[attemptsField] = (user[attemptsField] || 0) + 1;
  if (user[attemptsField] > 5)
    user[lockedField] = new Date(Date.now() + otpLockMs);
  await saveUser(user);
  if (user[attemptsField] > 5) {
    throw new AuthServiceError(
      429,
      "Bạn đã nhập sai OTP quá 5 lần, vui lòng thử lại sau",
    );
  }
  throw new AuthServiceError(400, "OTP không chính xác");
};

const assertOtpUnlocked = (user, prefix) => {
  const lockedUntil = user[`${prefix}OTPLockedUntil`];
  if (lockedUntil && lockedUntil > new Date()) {
    throw new AuthServiceError(
      429,
      "OTP đã bị khóa tạm thời, vui lòng thử lại sau",
    );
  }
};

const issueOtp = async (user, purpose) => {
  const otp = makeOtp();
  const now = new Date();
  if (purpose === "email-verification") {
    user.emailOTP = hashOtp(otp);
    user.emailOTPExpires = new Date(now.getTime() + otpLifetimeMs);
    user.emailOTPAttempts = 0;
    user.emailOTPLockedUntil = undefined;
    user.otpResendAt = new Date(now.getTime() + otpResendDelayMs);
  } else {
    user.resetPasswordOTP = hashOtp(otp);
    user.resetPasswordOTPExpires = new Date(now.getTime() + otpLifetimeMs);
    user.resetPasswordOTPAttempts = 0;
    user.resetPasswordOTPLockedUntil = undefined;
    user.resetPasswordOTPResendAt = new Date(now.getTime() + otpResendDelayMs);
    user.resetPasswordVerified = false;
    user.resetPasswordVerifiedAt = undefined;
  }
  await saveUser(user);
  try {
    await sendOtpEmail({ to: user.email, otp, purpose });
  } catch (error) {
    if (error instanceof EmailDeliveryError) {
      throw new AuthServiceError(error.status, error.message);
    }
    throw error;
  }
};

const issueEmailVerificationOtp = (user) =>
  issueOtp(user, "email-verification");

const verifyEmail = async (body) => {
  const input = requestBody(body);
  const email = requireEmail(input.email);
  const { otp } = input;
  if (typeof otp !== "string" || !otpPattern.test(otp)) {
    throw new AuthServiceError(400, "Email hoặc OTP không hợp lệ");
  }
  const user = await findUserByEmail(email, { select: "+emailOTP" });
  if (!user) throw new AuthServiceError(400, "Email hoặc OTP không hợp lệ");
  if (user.emailVerified) return { alreadyVerified: true };

  assertOtpUnlocked(user, "email");
  if (!user.emailOTPExpires || user.emailOTPExpires <= new Date()) {
    throw new AuthServiceError(400, "OTP đã hết hạn");
  }
  if (!validOtp(otp, user.emailOTP)) await recordInvalidOtp(user, "email");

  user.emailVerified = true;
  user.emailOTP = undefined;
  user.emailOTPExpires = undefined;
  user.emailOTPAttempts = 0;
  user.emailOTPLockedUntil = undefined;
  await saveUser(user);
  return { alreadyVerified: false };
};

const resendOtp = async (body) => {
  const email = requireEmail(requestBody(body).email);
  if (!emailVerificationEnabled()) return "disabled";
  const user = await findUserByEmail(email, { select: "+emailOTP" });
  if (!user || user.emailVerified) return "not-needed";
  if (user.otpResendAt && user.otpResendAt > new Date()) return "cooldown";
  await issueEmailVerificationOtp(user);
  return "sent";
};

const forgotPassword = async (body) => {
  const email = requireEmail(requestBody(body).email);
  const user = await findUserByEmail(email, { select: "+resetPasswordOTP" });
  if (!user || !user.isActive) return "not-found";
  if (
    user.resetPasswordOTPResendAt &&
    user.resetPasswordOTPResendAt > new Date()
  ) {
    return "cooldown";
  }
  await issueOtp(user, "password-reset");
  return "sent";
};

const verifyResetOtp = async (body) => {
  const input = requestBody(body);
  const email = requireEmail(input.email);
  const { otp } = input;
  if (typeof otp !== "string" || !otpPattern.test(otp)) {
    throw new AuthServiceError(400, "Email hoặc OTP không hợp lệ");
  }
  const user = await findUserByEmail(email, { select: "+resetPasswordOTP" });
  if (!user || !user.isActive)
    throw new AuthServiceError(400, "Email hoặc OTP không hợp lệ");
  assertOtpUnlocked(user, "resetPassword");
  if (
    !user.resetPasswordOTPExpires ||
    user.resetPasswordOTPExpires <= new Date()
  ) {
    throw new AuthServiceError(400, "OTP đã hết hạn");
  }
  if (!validOtp(otp, user.resetPasswordOTP))
    await recordInvalidOtp(user, "resetPassword");

  user.resetPasswordVerified = true;
  user.resetPasswordVerifiedAt = new Date();
  user.resetPasswordOTP = undefined;
  user.resetPasswordOTPAttempts = 0;
  user.resetPasswordOTPLockedUntil = undefined;
  await saveUser(user);
};

const resetPassword = async (body) => {
  const input = requestBody(body);
  const email = requireEmail(input.email);
  const { newPassword } = input;
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 6 ||
    newPassword.length > 128
  ) {
    throw new AuthServiceError(400, "Email hoặc mật khẩu mới không hợp lệ");
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);

  await withTransaction(async (session) => {
    const user = await findUserByEmail(email, {
      select: "+passwordHash",
      session,
    });
    if (
      !user ||
      !user.isActive ||
      !user.resetPasswordVerified ||
      !user.resetPasswordOTPExpires ||
      user.resetPasswordOTPExpires <= new Date()
    ) {
      throw new AuthServiceError(
        403,
        "Cần xác thực OTP hợp lệ trước khi đổi mật khẩu",
      );
    }

    user.passwordHash = passwordHash;
    user.passwordChangedAt = new Date();
    user.resetPasswordOTP = undefined;
    user.resetPasswordOTPExpires = undefined;
    user.resetPasswordOTPAttempts = 0;
    user.resetPasswordOTPLockedUntil = undefined;
    user.resetPasswordOTPResendAt = undefined;
    user.resetPasswordVerified = false;
    user.resetPasswordVerifiedAt = undefined;
    await saveUser(user, { session });
    await revokeRefreshTokens({ userId: user._id, revokedAt: null }, session);
  });
};

export {
  issueEmailVerificationOtp,
  verifyEmail,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};
