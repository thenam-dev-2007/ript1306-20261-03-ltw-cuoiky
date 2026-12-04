import api, { cleanParams } from "./api";

export const showtimeService = {
  // Lấy(GET) api showtime từ movies -> suất chiếu và chưa chiếu (phía khách)
  getShowtimes: async (params = {}, config = {}) => {
    const { data } = await api.get("/showtimes", { params: cleanParams(params), ...config });
    return data;
  },

  // POST api showtimes  (phía admin) –> lỗi 409 chồng giờ nằm trong error.data
  createShowtime: async (payload) => {
    const { data } = await api.post("/showtimes", payload);
    return data;
  },

  updateShowtime: async (id, payload) => {
    const { data } = await api.put(`/showtimes/${id}`, payload);
    return data;
  },

  deleteShowtime: async (id) => {
    const { data } = await api.delete(`/showtimes/${id}`);
    return data;
  },

  cancelShowtime: async (id) => {
    const { data } = await api.delete(`/showtimes/${id}`);
    return data;
  },
};