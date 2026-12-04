import VoucherUsage from "../models/voucherUsage.model.js";

// Đã dùng voucher này chưa (user + voucher là duy nhất)
const exists = async ({ voucherId, userId, session }) => {
  return VoucherUsage.exists({ voucherId, userId }).session(session ?? null);
};

// Tên cũ mà booking.service.js đang gọi
const hasUserUsed = exists;

const create = async ({ voucherId, userId, bookingId, session }) => {
  const [usage] = await VoucherUsage.create([{ voucherId, userId, bookingId }], { session });
  return usage;
};

// Danh sách voucherId mà user đã dùng (để ẩn khỏi danh sách "mã khả dụng")
const findVoucherIdsByUser = (userId) => VoucherUsage.distinct("voucherId", { userId });

const findByBookingIds = async (bookingIds, session) => {
  return VoucherUsage.find({ bookingId: { $in: bookingIds } })
    .select("voucherId")
    .session(session ?? null);
};

const deleteByIds = async (ids, session) => {
  return VoucherUsage.deleteMany({ _id: { $in: ids } }, { session });
};

const VoucherUsageRepository = {
  exists,
  hasUserUsed,
  create,
  findVoucherIdsByUser,
  findByBookingIds,
  deleteByIds,
};

export default VoucherUsageRepository;