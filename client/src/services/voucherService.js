import api from "./api";

export const voucherService = {
  getVouchers: async () => {
    const { data } = await api.get("/vouchers");
    return data;
  },
  createVoucher: async (payload) => {
    const { data } = await api.post("/vouchers", payload);
    return data;
  },
  updateVoucher: async (id, payload) => {
    const { data } = await api.put(`/vouchers/${id}`, payload);
    return data;
  },
  deactivateVoucher: async (id) => {
    const { data } = await api.delete(`/vouchers/${id}`);
    return data;
  },
};
