import "dotenv/config";
import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import { getRevenue } from "../services/stats.service.js";

const [from, to] = process.argv.slice(2);

await mongoose.connect(process.env.MONGO_URI ?? process.env.MONGODB_URI); // đổi tên biến cho khớp .env của nhóm
try {
  const stats = await getRevenue({ from, to });
  console.log(`Khoảng ngày: ${stats.from} → ${stats.to}`);
  console.log("Aggregation:", stats.total);

  const start = new Date(`${stats.from}T00:00:00.000+07:00`);
  const end = new Date(new Date(`${stats.to}T00:00:00.000+07:00`).getTime() + 24 * 60 * 60 * 1000);
  const bookings = await Booking.find({ status: "CONFIRMED", createdAt: { $gte: start, $lt: end } }).lean();

  const manualTotal = bookings.reduce((sum, b) => sum + b.totalAmount, 0);
  const manualByDate = new Map();
  bookings.forEach((b) => {
    const day = new Date(new Date(b.createdAt).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    manualByDate.set(day, (manualByDate.get(day) ?? 0) + b.totalAmount);
  });

  console.log(`Tính tay: ${bookings.length} đơn CONFIRMED, tổng ${manualTotal}`);
  console.log(manualTotal === stats.total.revenue ? "Tổng doanh thu KHỚP" : "Tổng doanh thu LỆCH");

  const mismatched = stats.byDate.filter((d) => d.revenue !== (manualByDate.get(d.date) ?? 0));
  console.log(mismatched.length === 0 ? "Doanh thu từng ngày KHỚP" : `${mismatched.length} ngày lệch: ${mismatched.map((d) => d.date).join(", ")}`);
} finally {
  await mongoose.disconnect();
}