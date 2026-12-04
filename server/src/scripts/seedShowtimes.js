import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime, { calcEndTime } from "../models/showtime.model.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";

const DAYS = 7; // số ngày tạo, bắt đầu từ NGÀY MAI (giờ Việt Nam)
const SLOT_HOURS = [10, 13, 16, 19, 22]; // giờ bắt đầu (giờ VN), cách nhau 3 tiếng
const BASE_PRICE = 80000;
const EVENING_EXTRA = 10000; // suất từ 16h trở đi
const WEEKEND_EXTRA = 10000; // thứ Bảy, Chủ nhật
const VIP_EXTRA = 30000; // ghế VIP = ghế thường + 30.000
const DAY_MS = 24 * 60 * 60 * 1000;

const vnDate = (offsetDays) =>
  new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY_MS).toISOString().slice(0, 10);

// Suất chiếu nào chưa có ghế (do tạo bằng Showtime.create) thì sinh ghế bổ sung
const ensureSeats = async (showtime, room) => {
  const existing = await ShowtimeSeatRepository.findSeatsByShowtime(showtime._id);
  if (existing.length > 0) return false;
  await ShowtimeSeatService.createSeatsForShowtime({ showtime, room });
  return true;
};

export const seedShowtimes = async () => {
  let movies = await Movie.find({ isActive: true, status: "nowShowing" }).sort({ _id: 1 });
  if (!movies.length) movies = await Movie.find({ isActive: true }).sort({ _id: 1 });
  const rooms = await Room.find({ isActive: true }).sort({ _id: 1 });

  if (!movies.length || !rooms.length) {
    console.log("Chưa có phim hoặc phòng. Hãy chạy seed phim và phòng trước (TV2-28).");
    return { created: 0, skipped: 0, seatsFilled: 0 };
  }

  let created = 0;
  let skipped = 0;
  let seatsFilled = 0;
  let pick = 0;

  for (let day = 1; day <= DAYS; day += 1) {
    const date = vnDate(day);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật, 6 = thứ Bảy
    const isWeekend = weekday === 0 || weekday === 6;

    for (const room of rooms) {
      for (const hour of SLOT_HOURS) {
        const movie = movies[pick % movies.length];
        pick += 1;

        const start = new Date(`${date}T${String(hour).padStart(2, "0")}:00:00+07:00`);
        const end = calcEndTime(start, movie.duration);

        // bỏ qua suất chiếu trùng giờ
        const overlap = await Showtime.exists({
          roomId: room._id,
          status: "scheduled",
          startTime: { $lt: end },
          endTime: { $gt: start },
        });
        if (overlap) {
          skipped += 1;
          continue;
        }

        const priceNormal = BASE_PRICE + (hour >= 16 ? EVENING_EXTRA : 0) + (isWeekend ? WEEKEND_EXTRA : 0);
        const showtime = await Showtime.create({
          movieId: movie._id,
          roomId: room._id,
          startTime: start,
          endTime: end,
          priceNormal,
          priceVip: priceNormal + VIP_EXTRA,
        });
        await ShowtimeSeatService.createSeatsForShowtime({ showtime, room });
        created += 1;
      }
    }
  }

  // Bổ sung ghế cho các suất đã tạo trước đó nhưng chưa có sơ đồ ghế
  const roomById = new Map(rooms.map((room) => [String(room._id), room]));
  const upcoming = await Showtime.find({ status: "scheduled", startTime: { $gt: new Date() } });
  for (const showtime of upcoming) {
    const room = roomById.get(String(showtime.roomId));
    if (room && (await ensureSeats(showtime, room))) seatsFilled += 1;
  }

  console.log(`Seed suất chiếu: tạo ${created}, bỏ qua ${skipped}, bổ sung ghế cho ${seatsFilled} suất cũ.`);
  return { created, skipped, seatsFilled };
};

if (path.resolve(process.argv[1] ?? "") === path.resolve(fileURLToPath(import.meta.url))) {
  await mongoose.connect(process.env.MONGO_URI ?? process.env.MONGODB_URI);
  try {
    await seedShowtimes();
  } finally {
    await mongoose.disconnect();
  }
}