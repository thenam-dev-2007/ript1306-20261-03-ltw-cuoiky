import { getRevenue as getRevenueService } from "../services/stats.service.js";

const getRevenue = async (req, res) => {
  const stats = await getRevenueService(req.validated?.query ?? req.query);
  return res.status(200).json(stats);
};

export { getRevenue };