import * as authService from "../services/auth.service.js";
import * as profileService from "../services/profile.service.js";
import { AuthServiceError } from "../utils/auth.js";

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

const getProfile = handle(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  return res.status(200).json({ user });
});

const updateProfile = handle(async (req, res) => {
  const user = await profileService.updateProfile(req.user.id, req.body);
  return res.status(200).json({ message: "Đã cập nhật hồ sơ", user });
});

const changePassword = handle(async (req, res) => {
  await profileService.changePassword({
    userId: req.user.id,
    tokenId: req.user.tokenId,
    body: req.body,
  });
  return res.status(200).json({
    message: "Đổi mật khẩu thành công, các thiết bị khác đã bị đăng xuất",
  });
});

export { getProfile, updateProfile, changePassword };
