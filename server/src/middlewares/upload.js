import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import AppError from "../utils/AppError.js";

// server/uploads (ngoài src, đã được .gitignore)
export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXTENSIONS = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const MAX_SIZE = 2 * 1024 * 1024; // 2MB

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    // Tên file do server tự đặt, đuôi lấy từ loại ảnh đã kiểm tra, không dùng tên người dùng gửi lên
    filename: (_req, file, cb) =>
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${EXTENSIONS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (_req, file, cb) =>
    EXTENSIONS[file.mimetype] ? cb(null, true) : cb(new AppError("Chỉ nhận ảnh JPG, PNG hoặc WebP", 400)),
}).single("image");

// Bọc multer để mọi lỗi tải file trả về cùng dạng AppError (400)
export const uploadImage = (req, res, next) =>
  upload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Ảnh tối đa 2MB" : "Tải ảnh thất bại";
      return next(new AppError(message, 400));
    }
    return next(err);
  });