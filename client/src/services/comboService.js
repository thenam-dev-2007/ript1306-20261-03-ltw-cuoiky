import api, { cleanParams } from "./api";

export const comboService = {
  uploadImage: async (file) => {
  const form = new FormData();
  form.append("image", file);
  const { data } = await api.post("/uploads", form, { headers: { "Content-Type": "multipart/form-data" } });
  return data; // { imageUrl }
  },
  // lấy api combo hiển thị phía khách các combo isActive
  getCombos: async (params = {}, config = {}) => {
    const { data } = await api.get("/combos", { params: cleanParams(params), ...config });
    return data;
  },

  createCombo: async (payload) => {
    const { data } = await api.post("/combos", payload);
    return data;
  },

  updateCombo: async (id, payload) => {
    const { data } = await api.put(`/combos/${id}`, payload);
    return data;
  },

  deleteCombo: async (id) => {
    const { data } = await api.delete(`/combos/${id}`);
    return data;
  },
};
