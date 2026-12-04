import Combo from "../models/combo.model.js";
import Booking from "../models/booking.model.js";

export const findMany = (filter) => Combo.find(filter).sort({ createdAt: 1, _id: 1 });

export const findById = (id) => Combo.findById(id);

// Tìm trùng tên KHÔNG phân biệt hoa thường ("Combo A" và "combo a" là một); excludeId để loại trừ chính combo đang sửa.
export const findByNameInsensitive = (name, excludeId) => {
  const filter = { name };
  if (excludeId) filter._id = { $ne: excludeId };
  return Combo.findOne(filter).collation({ locale: "vi", strength: 2 });
};

export const create = (data) => Combo.create(data);

export const remove = (combo) => combo.deleteOne();

export const isUsedInBookings = (comboId) => Booking.exists({ "combos.comboId": comboId });