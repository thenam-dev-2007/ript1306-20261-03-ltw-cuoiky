import "dotenv/config";
import mongoose from "mongoose";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime from "../models/showtime.model.js";

const walk = (plan, stages = [], indexes = []) => {
  if (!plan) return { stages, indexes };
  stages.push(plan.stage);
  if (plan.indexName) indexes.push(plan.indexName);
  walk(plan.inputStage, stages, indexes);
  (plan.inputStages ?? []).forEach((p) => walk(p, stages, indexes));
  return { stages, indexes };
};

const report = async (label, query) => {
  const raw = await query.explain("executionStats");
  const ex = Array.isArray(raw) ? raw[0] : raw;
  const winning = ex.queryPlanner.winningPlan;
  const { stages, indexes } = walk(winning.queryPlan ?? winning);
  const s = ex.executionStats;
  console.log(`\n${label}`);
  console.log(`  các bước : ${stages.join(" → ")}`);
  console.log(`  index    : ${indexes.join(", ") || "(không dùng index)"}`);
  console.log(`  đã duyệt : ${s.totalKeysExamined} key, ${s.totalDocsExamined} document → trả về ${s.nReturned}`);
};

await mongoose.connect(process.env.MONGO_URI ?? process.env.MONGODB_URI);
try {
  try {
    await Showtime.createIndexes();
  } catch (e) {
    console.log("Không tạo được index showtimes:", e.message);
    console.log("→ Có thể database đang có index cũ trùng khóa nhưng khác tùy chọn. Báo nhóm trước khi xóa index.");
  }
  const idx = (await Showtime.collection.indexes()).map((i) => `${i.name}${i.unique ? " (unique)" : ""}`);
  console.log("Index của collection showtimes:", idx.join(", "));

  const room = await Room.findOne();
  const movie = await Movie.findOne();
  const from = new Date();
  const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  if (room) {
    await report("Suất theo phòng + khoảng giờ, THIẾU status (không dùng được index một phần)",
      Showtime.find({ roomId: room._id, startTime: { $gte: from, $lt: to } }));
    await report("Suất theo phòng + khoảng giờ, CÓ status scheduled (giống API thật)",
      Showtime.find({ roomId: room._id, status: "scheduled", startTime: { $gte: from, $lt: to } }));
    await report("Kiểm tra chồng giờ khi tạo suất (giống createShowtime)",
      Showtime.find({ roomId: room._id, status: "scheduled", startTime: { $lt: to }, endTime: { $gt: from } }));
  }
  if (movie) {
    await report("Suất chiếu theo phim + giờ           (mong đợi index movieId_1_startTime_1)",
      Showtime.find({ movieId: movie._id, startTime: { $gte: from } }));
    await report(`Phim theo tên chính xác "${movie.title}"  (cần index title_1 của Movie)`,
      Movie.find({ title: movie.title }));
    await report("Tìm phim kiểu API: $regex không phân biệt hoa thường (thường không tận dụng tốt index)",
      Movie.find({ title: { $regex: movie.title.slice(0, 3), $options: "i" } }));
  }
} finally {
  await mongoose.disconnect();
}