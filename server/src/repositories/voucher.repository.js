import Voucher from "../models/voucher.model.js";

const AVAILABLE_FIELDS =
    "code description discountType discountValue minOrderAmount maxDiscountAmount endDate";

const findAll = () => Voucher.find().sort({ createdAt: -1 }).lean();

const findAvailable = (now) =>
    Voucher.find({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now },
        $expr: { $lt: ["$usedCount", "$usageLimit"] },
    })
        .select(AVAILABLE_FIELDS)
        .sort({ minOrderAmount: 1 })
        .lean();

const findByCode = (code, session) =>
    Voucher.findOne({ code: code.toUpperCase().trim() }).session(session);

const findById = (id, session) => Voucher.findById(id).session(session);

const create = (data) => Voucher.create(data);

const save = (voucher) => voucher.save();

const deactivateById = (id) =>
    Voucher.findByIdAndUpdate(id, { isActive: false }, { new: true });

// Tăng usedCount nguyên tử, chỉ thành công khi còn lượt
const incrementUsage = (voucherId, session) =>
    Voucher.findOneAndUpdate(
        { _id: voucherId, $expr: { $lt: ["$usedCount", "$usageLimit"] } },
        { $inc: { usedCount: 1 } },
        { new: true, session }
    );

// Hoàn lượt dùng (khi hủy); không cho usedCount xuống dưới 0
const decrementUsage = (voucherId, count, session) =>
    Voucher.updateOne(
        { _id: voucherId, usedCount: { $gte: count } },
        { $inc: { usedCount: -count } },
        { session }
    );

export default {
    findAll,
    findAvailable,
    findByCode,
    findById,
    create,
    save,
    deactivateById,
    incrementUsage,
    decrementUsage,
};