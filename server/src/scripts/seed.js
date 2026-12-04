import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connect from "../config/database.js";
import User from "../models/user.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime from "../models/showtime.model.js";
import Combo from "../models/combo.model.js";

const userSeeds = [
  { role: "admin", email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD, name: "Quản trị viên" },
  { role: "member", email: process.env.SEED_MEMBER_1_EMAIL, password: process.env.SEED_MEMBER_1_PASSWORD, name: "Thành viên 1" },
  { role: "member", email: process.env.SEED_MEMBER_2_EMAIL, password: process.env.SEED_MEMBER_2_PASSWORD, name: "Thành viên 2" },
];

const movies = [];

const rooms = [
  { name: "Phòng 1", rows: 10, seatsPerRow: 12, vipRows: [5, 6] },
  { name: "Phòng 2", rows: 8, seatsPerRow: 12, vipRows: [4, 5] },
];

const combos = [
  { name: "Combo Bắp Nước", description: "Một bắp rang và một nước ngọt.", price: 85000 },
  { name: "Combo Đôi", description: "Hai bắp rang và hai nước ngọt.", price: 150000 },
];

const validateSeedUsers = () => {
  for (const user of userSeeds) {
    if (!user.email || !user.password || user.password.length < 6) {
      throw new Error(`Cần cấu hình email và mật khẩu (ít nhất 6 ký tự) cho seed ${user.role}`);
    }
  }
  if (new Set(userSeeds.map(({ email }) => email.toLowerCase())).size !== userSeeds.length) {
    throw new Error("Email seed phải khác nhau");
  }
};

const seed = async () => {
  validateSeedUsers();
  await connect();

  for (const user of userSeeds) {
    const email = user.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(user.password, 10);
    await User.findOneAndUpdate(
      { email },
      { $set: { name: user.name, email, passwordHash, role: user.role, isActive: true } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  for (const movie of movies) {
    await Movie.findOneAndUpdate(
      { title: movie.title },
      { $set: movie },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  for (const room of rooms) {
    await Room.findOneAndUpdate(
      { name: room.name },
      { $set: room },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const savedMovies = await Movie.find({ title: { $in: movies.map(({ title }) => title) } });
  const savedRooms = await Room.find({ name: { $in: rooms.map(({ name }) => name) } });
  for (const [movieIndex, movie] of savedMovies.entries()) {
    for (const [roomIndex, room] of savedRooms.entries()) {
      const startTime = new Date();
      startTime.setDate(startTime.getDate() + movieIndex + 1);
      startTime.setHours(18 + roomIndex, 0, 0, 0);
      const endTime = new Date(startTime.getTime() + movie.duration * 60_000);
      await Showtime.findOneAndUpdate(
        { movieId: movie._id, roomId: room._id, startTime },
        {
          $setOnInsert: {
            movieId: movie._id,
            roomId: room._id,
            startTime,
            endTime,
            priceNormal: 100000,
            priceVip: 150000,
            status: "scheduled",
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
      );
    }
  }
  for (const combo of combos) {
    await Combo.findOneAndUpdate(
      { name: combo.name },
      { $set: combo },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  console.log("Seed thành công: tài khoản, phim, phòng, suất chiếu và combo mẫu.");
};

try {
  await seed();
} catch (error) {
  console.error("Seed thất bại:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
