import mongoose from "mongoose";
import Showtime, { calcEndTime } from "../models/showtime.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Booking from "../models/booking.model.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import ShowtimeSeatService from "./showtimeSeat.service.js";

export class ShowtimeEditError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = "ShowtimeEditError";
    this.status = status;
    this.extra = extra;
  }
}

const hasActiveBookings = (showtimeId, session) =>
  Booking.exists({ showtimeId, status: { $in: ["PENDING", "CONFIRMED"] } }).session(session);

const conflictInfo = (c) => ({ id: c._id, movie: c.movieId?.title, startTime: c.startTime, endTime: c.endTime });

export const updateShowtime = async (id, changes) => {
  if (!mongoose.isValidObjectId(id)) throw new ShowtimeEditError(400, "Suất chiếu không hợp lệ");

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const showtime = await Showtime.findById(id).session(session);
      if (!showtime) throw new ShowtimeEditError(404, "Không tìm thấy suất chiếu");
      if (showtime.status === "cancelled") throw new ShowtimeEditError(409, "Suất chiếu đã hủy, không thể sửa");
      if (showtime.startTime <= new Date()) throw new ShowtimeEditError(409, "Suất chiếu đã bắt đầu, không thể sửa");

      const next = {
        movieId: changes.movieId ?? String(showtime.movieId),
        roomId: changes.roomId ?? String(showtime.roomId),
        startTime: changes.startTime ? new Date(changes.startTime) : showtime.startTime,
      };
      const roomChanged = next.roomId !== String(showtime.roomId);
      const scheduleChanged =
        next.movieId !== String(showtime.movieId) ||
        roomChanged ||
        next.startTime.getTime() !== showtime.startTime.getTime();

      const priceNormal = changes.priceNormal ?? showtime.priceNormal;
      const priceVip = changes.priceVip ?? showtime.priceVip;
      const priceChanged = priceNormal !== showtime.priceNormal || priceVip !== showtime.priceVip;

      let newRoom = null;
      if (scheduleChanged) {
        if (await hasActiveBookings(showtime._id, session)) {
          throw new ShowtimeEditError(409, "Suất đã có vé, chỉ được sửa giá hoặc hủy suất");
        }

        const [movie, room] = await Promise.all([
          Movie.findOne({ _id: next.movieId, isActive: true }).session(session),
          Room.findOne({ _id: next.roomId, isActive: true }).session(session),
        ]);
        if (!movie || !room) throw new ShowtimeEditError(404, "Không tìm thấy phim hoặc phòng đang hoạt động");
        newRoom = room;

        const endTime = calcEndTime(next.startTime, movie.duration);
        const conflict = await Showtime.findOne({
          _id: { $ne: showtime._id },
          roomId: next.roomId,
          status: "scheduled",
          startTime: { $lt: endTime },
          endTime: { $gt: next.startTime },
        })
          .populate("movieId", "title")
          .session(session);
        if (conflict) {
          throw new ShowtimeEditError(409, "Phòng đã có suất chiếu trùng giờ", { conflict: conflictInfo(conflict) });
        }

        showtime.set({ movieId: next.movieId, roomId: next.roomId, startTime: next.startTime, endTime });
      }

      showtime.priceNormal = priceNormal;
      showtime.priceVip = priceVip;
      await showtime.save({ session }); // save() để hook của model chạy

      if (roomChanged) {
        // Đổi phòng: sơ đồ ghế cũ không còn đúng, sinh lại theo phòng mới với giá mới
        await ShowtimeSeatRepository.deleteByShowtime(showtime._id, session);
        await ShowtimeSeatService.createSeatsForShowtime({ showtime, room: newRoom, session });
      } else if (priceChanged) {
        // Chỉ đổi giá: cập nhật giá các ghế còn trống (ghế đã giữ/bán giữ nguyên giá)
        await ShowtimeSeatRepository.updatePriceByType({ showtimeId: showtime._id, seatType: "normal", price: priceNormal, session });
        await ShowtimeSeatRepository.updatePriceByType({ showtimeId: showtime._id, seatType: "vip", price: priceVip, session });
      }

      result = showtime;
    });
    return result;
  } catch (err) {
    if (err.code === 11000) throw new ShowtimeEditError(409, "Phòng đã có suất chiếu trùng giờ"); // hai admin sửa cùng lúc
    throw err;
  } finally {
    await session.endSession();
  }
};