import { Joi } from "../middlewares/validate.js";

const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/); // YYYY-MM-DD, tính theo giờ Việt Nam

export const revenueQuerySchema = Joi.object({
  from: day.label("Từ ngày"),
  to: day.label("Đến ngày"),
})
  .custom((value, helpers) => (value.from && value.to && value.from > value.to ? helpers.error("any.invalid") : value))
  .messages({ "any.invalid": "«Từ ngày» phải trước hoặc bằng «Đến ngày»" });