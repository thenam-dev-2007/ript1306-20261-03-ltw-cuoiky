import express, { Router } from "express";
import { requireRole, verifyToken } from "../middlewares/auth.js";
import { UPLOAD_DIR, uploadImage } from "../middlewares/upload.js";
import AppError from "../utils/AppError.js";

const router = Router();

// Ảnh đã tải lên: công khai (trang Khuyến mãi, chọn combo đều cần xem)
router.use("/files", express.static(UPLOAD_DIR, { index: false, maxAge: "7d" }));

// POST /api/uploads  (form-data, field "image") — chỉ admin
router.post("/", verifyToken, requireRole("admin"), uploadImage, (req, res) => {
  if (!req.file) throw new AppError("Vui lòng chọn một ảnh", 400);
  const imageUrl = `${req.protocol}://${req.get("host")}/api/uploads/files/${req.file.filename}`;
  return res.status(201).json({ imageUrl });
});

export default router;