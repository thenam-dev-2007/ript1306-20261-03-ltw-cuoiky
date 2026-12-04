import api, { cleanParams } from "./api";

export const statsService = {
  // lấy api stat -> doanh thu theo phim và theo ngày
  getRevenue: async (params = {}, config = {}) => {
    const { data } = await api.get("/stats/revenue", { params: cleanParams(params), ...config });
    return data;
  },
};