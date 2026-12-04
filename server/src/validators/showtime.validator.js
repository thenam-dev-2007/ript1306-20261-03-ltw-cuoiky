import { Joi } from "../middlewares/validate.js";
import { objectId } from "./common.js";

// GET /api/showtimes?movieId=&roomId=&date=YYYY-MM-DD
export const listShowtimesQuerySchema = Joi.object({
  movieId: objectId.label("Phim"),
  roomId: objectId.label("Phòng"),
  date: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .label("Ngày lọc"),
    includePast: Joi.boolean().label("includePast"), 
});

// POST /api/showtimes phía (admin)
export const createShowtimeSchema = Joi.object({
  movieId: objectId.required().label("Phim"),
  roomId: objectId.required().label("Phòng"),
  startTime: Joi.date().iso().greater("now").required().label("Giờ bắt đầu"),
  priceNormal: Joi.number().positive().required().label("Giá ghế thường"),
  priceVip: Joi.number().positive().required().label("Giá ghế VIP"),
});

export const updateShowtimeSchema = Joi.object({
  movieId: objectId.label("Phim"),
  roomId: objectId.label("Phòng"),
  startTime: Joi.date().iso().greater("now").label("Giờ bắt đầu"),
  priceNormal: Joi.number().positive().label("Giá ghế thường"),
  priceVip: Joi.number().positive().label("Giá ghế VIP"),
}).min(1);