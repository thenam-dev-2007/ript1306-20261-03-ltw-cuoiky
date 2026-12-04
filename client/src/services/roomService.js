import api, { cleanParams } from "./api";

export const roomService = {
  // GET /api/rooms?page=&limit=  → { rooms, total, totalPages, pagination }
  getRooms: async (params = {}, config = {}) => {
    const { data } = await api.get("/rooms", { params: cleanParams(params), ...config });
    return data;
  },
  getRoom: async (id, config = {}) => {
    const { data } = await api.get(`/rooms/${id}`, config);
    return data;
  },
  createRoom: async (payload) => {
    const { data } = await api.post("/rooms", payload);
    return data;
  },
  updateRoom: async (id, payload) => {
    const { data } = await api.put(`/rooms/${id}`, payload);
    return data;
  },
  deleteRoom: async (id) => {
    const { data } = await api.delete(`/rooms/${id}`);
    return data;
  },
};
