import bcrypt from "bcryptjs";
import {
  createUser,
  findUserByEmail,
  findUserById,
  userExistsByEmail,
} from "../repositories/auth.repository.js";
import { issueEmailVerificationOtp } from "./otp.service.js";
import { issueLoginTokens } from "./token.service.js";
import {
  AuthServiceError,
  emailPattern,
  normalizeEmail,
  publicUser,
  requestBody,
} from "../utils/auth.js";

const emailVerificationEnabled = () =>
  process.env.EMAIL_VERIFICATION_ENABLED === "true";

const register = async (body) => {
  const input = requestBody(body);
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = normalizeEmail(input.email);
  const { password } = input;
  if (
    !name ||
    name.length > 100 ||
    !emailPattern.test(email) ||
    email.length > 254
  ) {
    throw new AuthServiceError(400, "Tên hoặc email không hợp lệ");
  }
  if (
    typeof password !== "string" ||
    password.length < 6 ||
    password.length > 128
  ) {
    throw new AuthServiceError(400, "Mật khẩu phải có từ 6 đến 128 ký tự");
  }
  if (await userExistsByEmail(email)) {
    throw new AuthServiceError(400, "Email này đã được sử dụng");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await createUser({
      name,
      email,
      passwordHash,
      emailVerified: !emailVerificationEnabled(),
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw new AuthServiceError(400, "Email này đã được sử dụng");
    }
    throw error;
  }

  const verificationRequired = emailVerificationEnabled();
  if (verificationRequired) await issueEmailVerificationOtp(user);
  return { user: publicUser(user), verificationRequired };
};

const login = async (body) => {
  const input = requestBody(body);
  const email = normalizeEmail(input.email);
  const { password } = input;
  if (!emailPattern.test(email) || typeof password !== "string" || !password) {
    throw new AuthServiceError(400, "Vui lòng nhập email và mật khẩu hợp lệ");
  }

  const user = await findUserByEmail(email, { select: "+passwordHash" });
  if (
    !user ||
    !user.isActive ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new AuthServiceError(401, "Email hoặc mật khẩu không đúng");
  }
  if (emailVerificationEnabled() && !user.emailVerified) {
    throw new AuthServiceError(
      403,
      "Vui lòng xác thực email trước khi đăng nhập",
    );
  }

  const tokens = await issueLoginTokens(user);
  return { ...tokens, user: publicUser(user) };
};

const getMe = async (userId) => {
  const user = await findUserById(userId);
  if (!user) throw new AuthServiceError(404, "Không tìm thấy người dùng");
  return publicUser(user);
};

export { register, login, getMe };
