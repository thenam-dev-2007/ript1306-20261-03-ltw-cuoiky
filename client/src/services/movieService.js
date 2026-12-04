import api, { cleanParams } from "./api";

export const movieService = {
  getMovies: async (params = {}, config = {}) => {
    const { data } = await api.get("/movies", { params: cleanParams(params), ...config });
    return data;
  },

  // danh sách thể loại có thật trong dữ liệu (cho bộ lọc)
  getGenres: async (config = {}) => {
    const { data } = await api.get("/movies/genres", config);
    return data.genres ?? [];
  },

  // lấy api id Movie
  getMovieById: async (id, config = {}) => {
    const { data } = await api.get(`/movies/${id}`, config);
    return data;
  },

  // 3 hàm sử dụng cho chức năng admin
  createMovie: async (payload) => {
    const { data } = await api.post("/movies", payload);
    return data;
  },

  updateMovie: async (id, payload) => {
    const { data } = await api.put(`/movies/${id}`, payload);
    return data;
  },

  deleteMovie: async (id) => {
    const { data } = await api.delete(`/movies/${id}`);
    return data;
  },
};