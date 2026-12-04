import * as service from "../services/combo.service.js";
import { ComboServiceError } from "../services/combo.service.js";

const withServiceErrors = (handler) => async (req, res) => {
  try {
    return await handler(req, res);
  } catch (err) {
    if (err instanceof ComboServiceError) return res.status(err.status).json({ message: err.message });
    throw err;
  }
};

const listCombos = withServiceErrors(async (req, res) => {
  const { all } = req.validated?.query ?? req.query;
  const combos = await service.listCombos({ isAdmin: req.user?.role === "admin", all: all === true || all === "true" });
  return res.status(200).json({ combos });
});

const createCombo = withServiceErrors(async (req, res) => {
  const combo = await service.createCombo(req.body);
  return res.status(201).json({ message: "Thêm combo thành công", combo });
});

const updateCombo = withServiceErrors(async (req, res) => {
  const combo = await service.updateCombo(req.params.id, req.body);
  return res.status(200).json({ message: "Cập nhật combo thành công", combo });
});

const deleteCombo = withServiceErrors(async (req, res) => {
  const combo = await service.deleteCombo(req.params.id);
  return res.status(200).json({ message: "Đã xóa combo", combo });
});

export { listCombos, createCombo, updateCombo, deleteCombo };