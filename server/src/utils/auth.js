import AppError from "../utils/AppError.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const otpPattern = /^\d{6}$/;
class AuthServiceError extends AppError {
  constructor(status, message) {
    super(message, status);
    this.name = "AuthServiceError";
  }
}

const requestBody = (body) => body && typeof body === "object" && !Array.isArray(body) ? body : {};
const normalizeEmail = (email) => typeof email === "string" ? email.trim().toLowerCase() : "";

const requireEmail = (email) => {
  const normalized = normalizeEmail(email);
  if (!emailPattern.test(normalized) || normalized.length > 254) {
    throw new AuthServiceError(400, "Email không hợp lệ");
  }
  return normalized;
};

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone ?? "",
  createdAt: user.createdAt,
});

export {
  AuthServiceError,
  emailPattern,
  otpPattern,
  requestBody,
  normalizeEmail,
  requireEmail,
  publicUser,
};
