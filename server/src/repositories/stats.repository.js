import Booking from "../models/booking.model.js";
import Showtime from "../models/showtime.model.js";
import Movie from "../models/movie.model.js";
import Ticket from "../models/ticket.model.js";

const TZ = "Asia/Ho_Chi_Minh";
const CONFIRMED = "CONFIRMED";

// Gom doanh thu của các đơn CONFIRMED có confirmedAt trong [start, end)
export const revenueFacets = async (start, end) => {
  const [result] = await Booking.aggregate([
    { $match: { status: CONFIRMED, confirmedAt: { $gte: start, $lt: end } } },
    // đơn -> suất chiếu -> phim
    { $lookup: { from: Showtime.collection.name, localField: "showtimeId", foreignField: "_id", as: "showtime" } },
    { $unwind: "$showtime" },
    { $lookup: { from: Movie.collection.name, localField: "showtime.movieId", foreignField: "_id", as: "movie" } },
    { $unwind: "$movie" },
    // đếm vé của đơn = số vé còn hiệu lực (valid hoặc used) trỏ về đơn, không tính vé đã hủy
    {
      $lookup: {
        from: Ticket.collection.name,
        let: { bookingId: "$_id" },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ["$bookingId", "$$bookingId"] }, { $in: ["$status", ["valid", "used"]] }] } } },
          { $count: "n" },
        ],
        as: "seatCount",
      },
    },
    { $addFields: { tickets: { $ifNull: [{ $arrayElemAt: ["$seatCount.n", 0] }, 0] } } },
    {
      $facet: {
        // theo phim
        byMovie: [
          {
            $group: {
              _id: "$movie._id",
              title: { $first: "$movie.title" },
              revenue: { $sum: "$totalAmount" },
              ticketCount: { $sum: "$tickets" },
              bookingCount: { $sum: 1 },
            },
          },
          { $sort: { revenue: -1 } },
        ],
        // theo ngày đặt, quy về ngày giờ Việt Nam (đơn lúc 00:30 giờ VN tính vào đúng ngày đó)
        byDate: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$confirmedAt", timezone: TZ } },
              revenue: { $sum: "$totalAmount" },
              ticketCount: { $sum: "$tickets" },
              bookingCount: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        // tổng
        total: [{ $group: { _id: null, revenue: { $sum: "$totalAmount" }, ticketCount: { $sum: "$tickets" }, bookingCount: { $sum: 1 } } }],
      },
    },
  ]);
  return result;
};