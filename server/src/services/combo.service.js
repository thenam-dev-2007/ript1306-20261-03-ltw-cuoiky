import * as repo from "../repositories/comboCatalog.repository.js";

export class ComboServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ComboServiceError";
    this.status = status;
  }
}

const duplicateName = () => new ComboServiceError(409, "Tên combo đã tồn tại");
    
export const listCombos = ({ isAdmin = false, all = false } = {}) => repo.findMany(isAdmin && all ? {} : { isActive: true });

export const createCombo = async (data) => {
  if (await repo.findByNameInsensitive(data.name)) throw duplicateName();
  try {
    return await repo.create(data);
  } catch (err) {
    if (err.code === 11000) throw duplicateName(); // hai admin tạo cùng tên cùng lúc: index unique chặn người đến sau
    throw err;
  }
};

export const updateCombo = async (id, changes) => {
  const combo = await repo.findById(id);
  if (!combo) throw new ComboServiceError(404, "Không tìm thấy combo");
  if (changes.name && (await repo.findByNameInsensitive(changes.name, combo._id))) throw duplicateName();

  combo.set(changes);
  try {
    return await combo.save(); // save() để các ràng buộc của model được kiểm tra lại
  } catch (err) {
    if (err.code === 11000) throw duplicateName();
    throw err;
  }
};

export const deleteCombo = async (id) => {
  const combo = await repo.findById(id);
  if (!combo) throw new ComboServiceError(404, "Không tìm thấy combo");
  if (await repo.isUsedInBookings(combo._id)) {
    throw new ComboServiceError(409, "Combo đã có trong đơn hàng nên không thể xóa. Hãy tắt combo (isActive = false) thay vì xóa.");
  }
  await repo.remove(combo);
  return combo;
};