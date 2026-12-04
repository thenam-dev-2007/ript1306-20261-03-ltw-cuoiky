import { Joi } from "../middlewares/validate.js";

const fields = {
  name: Joi.string().trim().min(2).max(100).label("Tên combo"),
  description: Joi.string().trim().allow("").max(300).label("Mô tả"),
  price: Joi.number().integer().positive().max(10_000_000).label("Giá"),
  imageUrl: Joi.string().trim().allow("").max(2048).pattern(/^(https?:\/\/|\/)/i).label("Đường dẫn ảnh"),
  isActive: Joi.boolean().label("Trạng thái bán"),
};

// POST /api/combos: bắt buộc có tên và giá
export const createComboSchema = Joi.object({ ...fields, name: fields.name.required(), price: fields.price.required() });

// PUT /api/combos/:id: gửi ít nhất một trường
export const updateComboSchema = Joi.object(fields).min(1);

// GET /api/combos?all=true (chỉ có tác dụng với admin)
export const listCombosQuerySchema = Joi.object({ all: Joi.boolean().label("all") });