import bcrypt from "bcryptjs";
import {
  findUserById,
  revokeRefreshTokens,
  saveUser,
} from "../repositories/auth.repository.js";
import { AuthServiceError, publicUser, requestBody } from "../utils/auth.js";

const phonePattern = /^(0|\+84)\d{9,10}$/;

const updateProfile = async (userId, body) => {
  const input = requestBody(body);
  const user = await findUserById(userId);
  if (!user) throw new AuthServiceError(404, "Không tìm thấy người dùng");

  if ("name" in input) {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!name || name.length > 100)
      throw new AuthServiceError(400, "Tên phải từ 1 đến 100 ký tự");
    user.name = name;
  }
  if ("phone" in input) {
    const phone = typeof input.phone === "string" ? input.phone.trim() : "";
    if (phone && !phonePattern.test(phone))
      throw new AuthServiceError(400, "Số điện thoại không hợp lệ");
    user.phone = phone;
  }

  await saveUser(user);
  return publicUser(user);
};

// Lưu ý: sai mật khẩu hiện tại trả 400 (không phải 401) để client không tưởng hết phiên và tự đăng xuất
const changePassword = async ({ userId, tokenId, body }) => {
  const { currentPassword, newPassword } = requestBody(body);
  if (typeof currentPassword !== "string" || !currentPassword) {
    throw new AuthServiceError(400, "Vui lòng nhập mật khẩu hiện tại");
  }
  if (
    typeof newPassword !== "string" ||
    newPassword.length < 6 ||
    newPassword.length > 128
  ) {
    throw new AuthServiceError(400, "Mật khẩu mới phải có từ 6 đến 128 ký tự");
  }
  if (newPassword === currentPassword) {
    throw new AuthServiceError(400, "Mật khẩu mới phải khác mật khẩu hiện tại");
  }

  const user = await findUserById(userId, { select: "+passwordHash" });
  if (!user) throw new AuthServiceError(404, "Không tìm thấy người dùng");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AuthServiceError(400, "Mật khẩu hiện tại không đúng");
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordChangedAt = new Date();
  await saveUser(user);

  // Đăng xuất các thiết bị khác, giữ phiên đang dùng
  await revokeRefreshTokens({
    userId: user._id,
    revokedAt: null,
    _id: { $ne: tokenId },
  });
};

export { updateProfile, changePassword };
