import mongoose from "mongoose";
import VoucherRepository from "../repositories/voucher.repository.js";
import VoucherUsageRepository from "../repositories/voucherUsage.repository.js";
import AppError from "../utils/AppError.js";
import { pickFields } from "../utils/pickFields.js";
import { calculateDiscount } from "../utils/pricing.js";

const EDITABLE_FIELDS = [
    "code",
    "description",
    "discountType",
    "discountValue",
    "minOrderAmount",
    "maxDiscountAmount",
    "startDate",
    "endDate",
    "usageLimit",
    "isActive",
];

const assertValidId = (id) => {
    if (!mongoose.isObjectIdOrHexString(id)) throw new AppError("Mã voucher không hợp lệ", 400);
};

/* ---------- Quy tắc dùng voucher (dùng chung cho validate / áp / xác nhận) ---------- */

const assertUsable = async ({ voucher, userId, subtotal, session }) => {
    const now = new Date();

    if (!voucher || !voucher.isActive || voucher.startDate > now || voucher.endDate < now) {
        throw new AppError("Voucher không hợp lệ hoặc đã hết hạn", 400);
    }
    if (voucher.usedCount >= voucher.usageLimit) {
        throw new AppError("Voucher đã hết lượt sử dụng", 409);
    }
    if (subtotal < voucher.minOrderAmount) {
        throw new AppError(
            `Đơn hàng tối thiểu ${voucher.minOrderAmount.toLocaleString("vi-VN")}đ để dùng voucher này`,
            400
        );
    }
    const used = await VoucherUsageRepository.exists({ voucherId: voucher._id, userId, session });
    if (used) throw new AppError("Bạn đã sử dụng voucher này rồi", 409);
};

// Hoàn lượt dùng voucher của các booking (hủy đơn, hủy vé cuối cùng, hủy suất chiếu)
const refundUsages = async (bookingIds, session) => {
    const usages = await VoucherUsageRepository.findByBookingIds(bookingIds, session);
    if (usages.length === 0) return 0;

    await VoucherUsageRepository.deleteByIds(usages.map(({ _id }) => _id), session);

    const counts = new Map();
    for (const { voucherId } of usages) {
        const key = String(voucherId);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [voucherId, count] of counts) {
        const result = await VoucherRepository.decrementUsage(voucherId, count, session);
        if (result.modifiedCount !== 1) {
            throw new AppError("Không thể hoàn lượt dùng voucher", 409);
        }
    }
    return usages.length;
};

/* ---------- Khách hàng ---------- */

const validateVoucher = async ({ code, orderAmount, userId }) => {
    const normalized = typeof code === "string" ? code.trim() : "";
    const amount = Number(orderAmount ?? 0);
    if (!normalized || !Number.isFinite(amount) || amount < 0) {
        throw new AppError("Vui lòng nhập mã voucher và số tiền hợp lệ", 400);
    }

    const voucher = await VoucherRepository.findByCode(normalized);
    if (!voucher || !voucher.isActive) {
        throw new AppError("Voucher không tồn tại hoặc đã bị vô hiệu hóa", 404);
    }
    await assertUsable({ voucher, userId, subtotal: amount });

    return {
        valid: true,
        voucher: {
            code: voucher.code,
            discountType: voucher.discountType,
            discountValue: voucher.discountValue,
            discountAmount: calculateDiscount(voucher, amount),
            endDate: voucher.endDate,
        },
    };
};

// Voucher còn dùng được với user (còn hạn, còn lượt, chưa dùng)
const listAvailableVouchers = async (userId) => {
    const [vouchers, usedIds] = await Promise.all([
        VoucherRepository.findAvailable(new Date()),
        VoucherUsageRepository.findVoucherIdsByUser(userId),
    ]);
    const used = new Set(usedIds.map(String));
    return vouchers.filter((voucher) => !used.has(String(voucher._id)));
};

/* ---------- Quản trị ---------- */

const listVouchers = () => VoucherRepository.findAll();

const createVoucher = (payload) =>
    VoucherRepository.create(pickFields(payload, EDITABLE_FIELDS));

const updateVoucher = async (id, payload) => {
    assertValidId(id);
    const updates = pickFields(payload, EDITABLE_FIELDS);
    if (Object.keys(updates).length === 0) {
        throw new AppError("Cần cung cấp ít nhất một trường hợp lệ để cập nhật", 400);
    }

    const voucher = await VoucherRepository.findById(id);
    if (!voucher) throw new AppError("Không tìm thấy voucher", 404);

    Object.assign(voucher, updates);
    return VoucherRepository.save(voucher); // chạy đủ validator của model
};

const deactivateVoucher = async (id) => {
    assertValidId(id);
    const voucher = await VoucherRepository.deactivateById(id);
    if (!voucher) throw new AppError("Không tìm thấy voucher", 404);
    return voucher;
};

const VoucherService = {
    assertUsable,
    refundUsages,
    validateVoucher,
    listAvailableVouchers,
    listVouchers,
    createVoucher,
    updateVoucher,
    deactivateVoucher,
};

export default VoucherService;