import "dotenv/config";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

mongoose.set("autoIndex", false);

const [{ default: connect }, { default: User }, { default: Movie }, { default: Room },
  { default: Voucher }, { default: Showtime }, { default: ShowtimeSeat }, { default: Booking },
  { default: Ticket }, { default: VoucherUsage }, { default: Combo }, { default: RefreshToken }] =
  await Promise.all([
    import("../config/database.js"),
    import("../models/user.model.js"),
    import("../models/movie.model.js"),
    import("../models/room.model.js"),
    import("../models/voucher.model.js"),
    import("../models/showtime.model.js"),
    import("../models/showtimeSeat.model.js"),
    import("../models/booking.model.js"),
    import("../models/ticket.model.js"),
    import("../models/voucherUsage.model.js"),
    import("../models/combo.model.js"),
    import("../models/refreshToken.model.js"),
  ]);

const migrationWarnings = [];
const fail = (message) => {
  throw new Error(message);
};

const ensureRoomLayout = async (rooms) => {
  const duplicateNames = await rooms.aggregate([
    { $group: { _id: "$name", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();
  if (duplicateNames.length) {
    fail(`Không thể tạo unique index rooms.name: tên phòng trùng ${duplicateNames.map(({ _id }) => _id).join(", ")}`);
  }

  const legacyRooms = await rooms.find({
    $or: [{ rows: { $exists: false } }, { seatsPerRow: { $exists: false } }],
  }).toArray();
  for (const room of legacyRooms) {
    const capacity = Number.isInteger(room.capacity) ? room.capacity : 1;
    const inferredRows = Number.isInteger(room.rowCount)
      ? room.rowCount
      : Math.max(
        1,
        Math.ceil(capacity / (Number.isInteger(room.columnCount) ? room.columnCount : Math.min(30, Math.ceil(Math.sqrt(capacity))))),
      );
    const rows = Number.isInteger(room.rows) ? room.rows : inferredRows;
    const inferredSeatsPerRow = Number.isInteger(room.columnCount)
      ? room.columnCount
      : Math.ceil(capacity / rows);
    const seatsPerRow = Number.isInteger(room.seatsPerRow) ? room.seatsPerRow : inferredSeatsPerRow;
    if (rows < 1 || rows > 30 || seatsPerRow < 1 || seatsPerRow > 30) {
      fail(`Phòng ${room.name} cần được chỉnh sơ đồ thủ công trước khi migrate`);
    }
    await rooms.updateOne(
      { _id: room._id },
      { $set: { rows, seatsPerRow, vipRows: Array.isArray(room.vipRows) ? room.vipRows : [] } },
    );
  }
  return legacyRooms.length;
};

const migrateMovies = async (movies) => {
  const result = await movies.updateMany(
    { status: { $in: ["now-showing", "coming-soon"] } },
    [{
      $set: {
        status: {
          $cond: [
            { $eq: ["$status", "now-showing"] },
            "nowShowing",
            "comingSoon",
          ],
        },
        legacyStatus: "$status",
      },
    }],
  );
  return result.modifiedCount || 0;
};

const migrateVouchers = async (vouchers) => {
  const legacyVouchers = await vouchers.find({ discountType: { $exists: false } }).toArray();
  for (const voucher of legacyVouchers) {
    const endDate = voucher.expiresAt instanceof Date ? voucher.expiresAt : new Date(voucher.expiresAt);
    const createdAt = voucher.createdAt instanceof Date ? voucher.createdAt : new Date();
    if (
      Number.isNaN(endDate.getTime())
      || !Number.isFinite(voucher.discountPercent)
      || voucher.discountPercent < 1
      || voucher.discountPercent > 100
    ) {
      fail(`Voucher ${voucher._id} thiếu dữ liệu hợp lệ để migrate`);
    }
    const startDate = createdAt < endDate ? createdAt : new Date(endDate.getTime() - 1);
    const usedCount = Math.max(0, Math.floor(voucher.usedCount || 0));
    const usageLimit = Math.ceil(Math.max(1, voucher.maxUses || 1, usedCount));
    await vouchers.updateOne(
      { _id: voucher._id },
      {
        $set: {
          description: voucher.description || "",
          discountType: "percent",
          discountValue: voucher.discountPercent,
          minOrderAmount: 0,
          maxDiscountAmount: null,
          startDate,
          endDate,
          usageLimit,
          usedCount,
          isActive: voucher.isActive !== false,
        },
      },
    );
  }
  return legacyVouchers.length;
};

const getOrCreateShowtime = async (collections, oldBooking, room, movie) => {
  const startTime = new Date(oldBooking.showtime);
  if (Number.isNaN(startTime.getTime())) fail(`Đơn ${oldBooking._id} có showtime không hợp lệ`);
  const existing = await collections.showtimes.findOne({ roomId: room._id, startTime });
  if (existing) {
    if (String(existing.movieId) !== String(movie._id)) {
      fail(`Phòng ${room.name} có hai phim trùng giờ chiếu ${startTime.toISOString()}`);
    }
    return existing;
  }

  const seats = Array.isArray(oldBooking.seats) ? oldBooking.seats : [];
  const total = Number.isFinite(oldBooking.totalPrice) ? Math.max(0, oldBooking.totalPrice) : 0;
  const priceNormal = Math.max(1, Math.floor(total / Math.max(seats.length, 1)));
  const showtime = {
    movieId: movie._id,
    roomId: room._id,
    startTime,
    endTime: new Date(startTime.getTime() + movie.duration * 60_000),
    priceNormal,
    priceVip: priceNormal,
    status: "scheduled",
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  try {
    const result = await collections.showtimes.insertOne(showtime);
    return { ...showtime, _id: result.insertedId };
  } catch (error) {
    if (error.code !== 11000) throw error;
    const raced = await collections.showtimes.findOne({ roomId: room._id, startTime });
    if (!raced) throw error;
    return raced;
  }
};
const seatPosition = (label) => {
  const match = /^([A-Z]+)(\d{1,2})$/.exec(label);
  if (!match) return null;
  const row = [...match[1]].reduce((value, character) => (
    value * 26 + character.charCodeAt(0) - 64
  ), 0);
  return { row, column: Number(match[2]) };
};

const migrateBookings = async (collections) => {
  const oldBookings = await collections.bookings.find({
    user: { $exists: true },
    movie: { $exists: true },
    room: { $exists: true },
    showtime: { $exists: true },
  }).toArray();
  let converted = 0;

  for (const oldBooking of oldBookings) {
    const seats = Array.isArray(oldBooking.seats)
      ? [...new Set(oldBooking.seats.map((seat) => String(seat).trim().toUpperCase()))]
      : [];
    if (!seats.length || seats.length !== (oldBooking.seats || []).length) {
      fail(`Đơn ${oldBooking._id} có danh sách ghế rỗng hoặc trùng`);
    }

    const [room, movie] = await Promise.all([
      collections.rooms.findOne({ _id: oldBooking.room }),
      collections.movies.findOne({ _id: oldBooking.movie }),
    ]);
    if (!room || !movie || !room.rows || !room.seatsPerRow || !movie.duration) {
      fail(`Đơn ${oldBooking._id} thiếu phòng/phim hoặc metadata để migrate`);
    }
    if (seats.some((seat) => {
      const position = seatPosition(seat);
      return !position
        || position.row > room.rows
        || position.column < 1
        || position.column > room.seatsPerRow;
    })) {
      fail(`Đơn ${oldBooking._id} có ghế không khớp sơ đồ phòng`);
    }
    const showtime = await getOrCreateShowtime(collections, oldBooking, room, movie);
    const totalPrice = Number.isFinite(oldBooking.totalPrice) ? Math.max(0, oldBooking.totalPrice) : 0;
    const oldVoucher = oldBooking.couponCode
      ? await collections.vouchers.findOne({ code: oldBooking.couponCode.trim().toUpperCase() })
      : null;
    const bookingCode = oldBooking.bookingCode || oldBooking.ticketCode
      || `BK-LEGACY-${randomBytes(8).toString("hex").toUpperCase()}`;
    const legacyStatus = oldBooking.legacyStatus || oldBooking.status;
    const status = legacyStatus === "cancelled" ? "cancelled" : "confirmed";

    await collections.bookings.updateOne(
      { _id: oldBooking._id },
      {
        $set: {
          bookingCode,
          userId: oldBooking.userId || oldBooking.user,
          showtimeId: oldBooking.showtimeId || showtime._id,
          voucherId: oldBooking.voucherId || oldVoucher?._id || null,
          voucherCode: oldBooking.voucherCode || oldBooking.couponCode || null,
          seatCount: seats.length,
          combos: Array.isArray(oldBooking.combos) ? oldBooking.combos : [],
          comboTotal: Number.isFinite(oldBooking.comboTotal) ? oldBooking.comboTotal : 0,
          subtotal: Number.isFinite(oldBooking.subtotal) ? oldBooking.subtotal : totalPrice,
          discountAmount: Number.isFinite(oldBooking.discountAmount) ? oldBooking.discountAmount : 0,
          totalPrice,
          status,
          cancelledAt: status === "cancelled" ? oldBooking.cancelledAt || oldBooking.updatedAt || new Date() : null,
          ...(legacyStatus ? { legacyStatus } : {}),
        },
      },
    );

    let remainingPrice = totalPrice;
    for (let index = 0; index < seats.length; index += 1) {
      const seatLabel = seats[index];
      const price = index === seats.length - 1
        ? remainingPrice
        : Math.floor(totalPrice / seats.length);
      remainingPrice -= price;
      const ticketStatus = legacyStatus === "cancelled"
        ? "cancelled"
        : legacyStatus === "completed" ? "used" : "valid";
      const ticket = await collections.tickets.findOne({
        bookingId: oldBooking._id,
        seatLabel,
      });
      if (!ticket) {
        await collections.tickets.insertOne({
          ticketCode: `LEG-${randomBytes(10).toString("hex").toUpperCase()}`,
          bookingId: oldBooking._id,
          userId: oldBooking.user,
          showtimeId: showtime._id,
          seatLabel,
          seatType: "normal",
          price,
          status: ticketStatus,
          usedAt: ticketStatus === "used" ? showtime.startTime : null,
          createdAt: oldBooking.createdAt || new Date(),
          updatedAt: new Date(),
        });
      }

      const existingSeat = await collections.showtimeSeats.findOne({
        showtimeId: showtime._id,
        seatLabel,
      });
      if (existingSeat && String(existingSeat.bookingId) !== String(oldBooking._id)) {
        fail(`Ghế ${seatLabel} của suất ${showtime._id} bị trùng giữa các đơn cũ`);
      }
      const seatStatus = ticketStatus === "cancelled" ? "cancelled" : "confirmed";
      await collections.showtimeSeats.updateOne(
        { showtimeId: showtime._id, seatLabel },
        {
          $setOnInsert: {
            showtimeId: showtime._id,
            seatLabel,
            status: seatStatus,
            userId: oldBooking.user,
            bookingId: oldBooking._id,
            holdExpiresAt: null,
            createdAt: oldBooking.createdAt || new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );
    }
    if (oldBooking.couponCode) {
      migrationWarnings.push(`Đơn ${oldBooking._id}: giữ voucherCode nhưng không suy đoán discountAmount cũ`);
    }
    if (oldBooking.status === "completed") {
      migrationWarnings.push(`Đơn ${oldBooking._id}: trạng thái cũ completed được lưu ở legacyStatus; vé chuyển sang used`);
    }
    converted += 1;
  }
  return converted;
};

const run = async () => {
  await connect();
  const db = mongoose.connection.db;
  const collections = {
    rooms: db.collection("rooms"),
    movies: db.collection("movies"),
    vouchers: db.collection("vouchers"),
    bookings: db.collection("bookings"),
    showtimes: db.collection("showtimes"),
    showtimeSeats: db.collection("showtimeseats"),
    tickets: db.collection("tickets"),
  };

  const roomCount = await ensureRoomLayout(collections.rooms);
  const movieCount = await migrateMovies(collections.movies);
  const voucherCount = await migrateVouchers(collections.vouchers);
  const bookingCount = await migrateBookings(collections);

  const bookingCollectionExists = await db.listCollections({ name: "bookings" }, { nameOnly: true }).hasNext();
  const oldTicketCodeIndex = bookingCollectionExists
    ? (await collections.bookings.indexes()).find((index) => index.unique && index.key?.ticketCode === 1)
    : null;
  if (oldTicketCodeIndex) await collections.bookings.dropIndex(oldTicketCodeIndex.name);

  for (const model of [
    User,
    Movie,
    Room,
    Voucher,
    Showtime,
    ShowtimeSeat,
    Booking,
    Ticket,
    VoucherUsage,
    Combo,
    RefreshToken,
  ]) {
    await model.createIndexes();
  }

  console.log(`Migration hoàn tất: ${roomCount} phòng, ${movieCount} phim, ${voucherCount} voucher, ${bookingCount} đơn cũ.`);
  console.log("Các collection/field cũ được giữ lại; refresh token cũ cần đăng nhập lại.");
  for (const warning of migrationWarnings) console.warn(`Cần đối chiếu: ${warning}`);
};

try {
  await run();
} catch (error) {
  console.error("Migration thất bại:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
