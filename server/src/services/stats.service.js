import { revenueFacets } from "../repositories/stats.repository.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const MAX_DAYS = 366;

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });
const vnDay = (offsetDays = 0) => new Date(Date.now() + VN_OFFSET_MS + offsetDays * DAY_MS).toISOString().slice(0, 10);

export const getRevenue = async ({ from, to } = {}) => {
  const toDay = to ?? vnDay(0);
  const fromDay = from ?? vnDay(-29);

  const start = new Date(`${fromDay}T00:00:00.000+07:00`); // 0h ngày bắt đầu (giờ VN)
  const endDay = new Date(`${toDay}T00:00:00.000+07:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(endDay.getTime())) throw badRequest("Ngày không hợp lệ");
  const end = new Date(endDay.getTime() + DAY_MS); 
  const days = Math.round((end - start) / DAY_MS);
  if (days < 1 || days > MAX_DAYS) throw badRequest(`Khoảng ngày phải từ 1 đến ${MAX_DAYS} ngày`);

  const { byMovie, byDate, total } = await revenueFacets(start, end);


  const byDay = new Map(byDate.map((item) => [item._id, item]));
  const filledByDate = Array.from({ length: days }, (_, i) => {
    const date = new Date(start.getTime() + i * DAY_MS + VN_OFFSET_MS).toISOString().slice(0, 10);
    const found = byDay.get(date);
    return { date, revenue: found?.revenue ?? 0, ticketCount: found?.ticketCount ?? 0, bookingCount: found?.bookingCount ?? 0 };
  });

  return {
    from: fromDay,
    to: toDay,
    total: total[0]
      ? { revenue: total[0].revenue, ticketCount: total[0].ticketCount, bookingCount: total[0].bookingCount }
      : { revenue: 0, ticketCount: 0, bookingCount: 0 },
    byMovie: byMovie.map((item) => ({
      movieId: item._id,
      title: item.title,
      revenue: item.revenue,
      ticketCount: item.ticketCount,
      bookingCount: item.bookingCount,
    })),
    byDate: filledByDate,
  };
};