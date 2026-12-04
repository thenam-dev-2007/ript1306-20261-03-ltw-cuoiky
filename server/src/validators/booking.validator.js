import Joi from "joi";
import { objectId } from "./common.js";
import { MAX_SEATS_PER_BOOKING } from "../config/booking.js";

const sameId = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export const bookingIdParamsSchema = Joi.object({
    bookingId: objectId.required().label("Mã booking"),
});

export const holdSeatsSchema = Joi.object({
    showtimeId: objectId.required().label("Mã suất chiếu"),
    seatIds: Joi.array()
        .items(objectId.label("Mã ghế"))
        .max(MAX_SEATS_PER_BOOKING)
        .unique(sameId)
        .required()
        .label("Danh sách ghế")
        .messages({
            "array.base": "{{#label}} không hợp lệ",
            "array.max": `Chỉ được chọn tối đa ${MAX_SEATS_PER_BOOKING} ghế`,
            "array.unique": "Danh sách ghế bị trùng",
        }),
});

export const setCombosSchema = Joi.object({
    combos: Joi.array()
        .items(
        Joi.object({
            comboId: objectId.required().label("Mã combo"),
            quantity: Joi.number().integer().min(1).max(20).required().label("Số lượng combo"),
        }).messages({ "object.base": "Combo không hợp lệ" })
        )
        .max(20)
        .unique((a, b) => sameId(a.comboId, b.comboId))
        .required()
        .label("Danh sách combo")
        .messages({
            "array.base": "{{#label}} không hợp lệ",
            "array.max": "Danh sách combo quá dài",
            "array.unique": "Combo bị trùng trong danh sách",
        }),
});

export const applyVoucherSchema = Joi.object({
    code: Joi.string().trim().max(40).required().label("Mã voucher"),
});

// Định dạng email/SĐT do booking.service.parseRecipient kiểm tra tiếp
export const confirmBookingSchema = Joi.object({
    customerName: Joi.string().trim().min(2).max(100).required().label("Họ và tên"),
    customerContact: Joi.string().trim().max(120).required().label("Số điện thoại hoặc email"),
});