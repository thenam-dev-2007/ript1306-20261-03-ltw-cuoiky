import assert from "node:assert/strict";
import test, { afterEach, describe, mock } from "node:test";
import mongoose from "mongoose";
import VoucherService from "../src/services/voucher.service.js";
import ShowtimeService from "../src/services/showtime.service.js";
import ShowtimeSeatService from "../src/services/showtimeSeat.service.js";
import { getRevenue } from "../src/services/stats.service.js";
import VoucherRepository from "../src/repositories/voucher.repository.js";
import VoucherUsageRepository from "../src/repositories/voucherUsage.repository.js";
import ShowtimeRepository from "../src/repositories/showtime.repository.js";
import ShowtimeSeatRepository from "../src/repositories/showtimeSeat.repository.js";
import BookingRepository from "../src/repositories/booking.repository.js";
import { SEAT_HOLD_DURATION_MS } from "../src/config/booking.js";

const ID = "507f1f77bcf86cd799439011";
const USER = "507f1f77bcf86cd799439099";
const HOUR = 60 * 60 * 1000;

afterEach(() => mock.restoreAll());

const rejectsWith = (promise, status, message) =>
  assert.rejects(promise, (error) => {
    assert.equal(error.status, status);
    if (message) assert.match(error.message, message);
    return true;
  });

const makeVoucher = (overrides = {}) => ({
  _id: new mongoose.Types.ObjectId(),
  code: "SALE10",
  isActive: true,
  discountType: "percent",
  discountValue: 10,
  minOrderAmount: 0,
  maxDiscountAmount: null,
  startDate: new Date(Date.now() - HOUR),
  endDate: new Date(Date.now() + HOUR),
  usageLimit: 100,
  usedCount: 0,
  ...overrides,
});

describe("VoucherService.assertUsable", () => {
  const noUsage = () => mock.method(VoucherUsageRepository, "exists", async () => false);

  test("voucher hợp lệ thì không ném lỗi", async () => {
    noUsage();
    await VoucherService.assertUsable({ voucher: makeVoucher(), userId: USER, subtotal: 100_000 });
  });

  test("voucher null / vô hiệu / chưa bắt đầu / hết hạn -> 400", async () => {
    noUsage();
    const cases = [
      null,
      makeVoucher({ isActive: false }),
      makeVoucher({ startDate: new Date(Date.now() + HOUR) }),
      makeVoucher({ endDate: new Date(Date.now() - HOUR) }),
    ];
    for (const voucher of cases) {
      await rejectsWith(
        VoucherService.assertUsable({ voucher, userId: USER, subtotal: 100_000 }),
        400,
        /không hợp lệ hoặc đã hết hạn/
      );
    }
  });

  test("hết lượt sử dụng -> 409", async () => {
    noUsage();
    await rejectsWith(
      VoucherService.assertUsable({
        voucher: makeVoucher({ usageLimit: 5, usedCount: 5 }),
        userId: USER,
        subtotal: 100_000,
      }),
      409,
      /hết lượt/
    );
  });

  test("chưa đạt đơn tối thiểu -> 400", async () => {
    noUsage();
    await rejectsWith(
      VoucherService.assertUsable({
        voucher: makeVoucher({ minOrderAmount: 200_000 }),
        userId: USER,
        subtotal: 199_999,
      }),
      400,
      /Đơn hàng tối thiểu/
    );
  });

  test("đạt đúng mức tối thiểu thì được dùng", async () => {
    noUsage();
    await VoucherService.assertUsable({
      voucher: makeVoucher({ minOrderAmount: 200_000 }),
      userId: USER,
      subtotal: 200_000,
    });
  });

  test("user đã dùng voucher này -> 409", async () => {
    mock.method(VoucherUsageRepository, "exists", async () => true);
    await rejectsWith(
      VoucherService.assertUsable({ voucher: makeVoucher(), userId: USER, subtotal: 100_000 }),
      409,
      /đã sử dụng/
    );
  });
});

describe("VoucherService.validateVoucher", () => {
  test("input sai -> 400 (mã rỗng, không phải chuỗi, số tiền âm / NaN)", async () => {
    for (const input of [
      { code: "", orderAmount: 1000 },
      { code: "   ", orderAmount: 1000 },
      { code: 123, orderAmount: 1000 },
      { code: "A", orderAmount: -1 },
      { code: "A", orderAmount: "abc" },
    ]) {
      await rejectsWith(VoucherService.validateVoucher({ ...input, userId: USER }), 400);
    }
  });

  test("không tìm thấy hoặc voucher bị vô hiệu -> 404", async () => {
    mock.method(VoucherRepository, "findByCode", async () => null);
    await rejectsWith(
      VoucherService.validateVoucher({ code: "NOPE", orderAmount: 1000, userId: USER }),
      404
    );
    mock.method(VoucherRepository, "findByCode", async () => makeVoucher({ isActive: false }));
    await rejectsWith(
      VoucherService.validateVoucher({ code: "OFF", orderAmount: 1000, userId: USER }),
      404
    );
  });

  test("hợp lệ: trả về số tiền giảm đã tính", async () => {
    const voucher = makeVoucher({ discountValue: 20, maxDiscountAmount: 15_000 });
    const find = mock.method(VoucherRepository, "findByCode", async () => voucher);
    mock.method(VoucherUsageRepository, "exists", async () => false);

    const result = await VoucherService.validateVoucher({
      code: "  sale10 ",
      orderAmount: "200000",
      userId: USER,
    });

    assert.equal(find.mock.calls[0].arguments[0], "sale10"); // đã trim
    assert.equal(result.valid, true);
    assert.equal(result.voucher.code, "SALE10");
    assert.equal(result.voucher.discountAmount, 15_000); // 20% = 40k, cắt trần 15k
    assert.equal(result.voucher.endDate, voucher.endDate);
  });

  test("orderAmount không truyền được coi là 0", async () => {
    mock.method(VoucherRepository, "findByCode", async () => makeVoucher({ minOrderAmount: 1 }));
    mock.method(VoucherUsageRepository, "exists", async () => false);
    await rejectsWith(
      VoucherService.validateVoucher({ code: "A", userId: USER }),
      400,
      /Đơn hàng tối thiểu/
    );
  });
});

describe("VoucherService.refundUsages", () => {
  test("không có usage nào thì trả 0 và không đụng tới voucher", async () => {
    mock.method(VoucherUsageRepository, "findByBookingIds", async () => []);
    const decrement = mock.method(VoucherRepository, "decrementUsage", async () => ({ modifiedCount: 1 }));
    assert.equal(await VoucherService.refundUsages([ID], null), 0);
    assert.equal(decrement.mock.callCount(), 0);
  });

  test("xóa usage và hoàn lượt, gom theo voucher", async () => {
    const v1 = new mongoose.Types.ObjectId();
    const v2 = new mongoose.Types.ObjectId();
    const usages = [
      { _id: "u1", voucherId: v1 },
      { _id: "u2", voucherId: v1 },
      { _id: "u3", voucherId: v2 },
    ];
    mock.method(VoucherUsageRepository, "findByBookingIds", async () => usages);
    const del = mock.method(VoucherUsageRepository, "deleteByIds", async () => {});
    const decrement = mock.method(VoucherRepository, "decrementUsage", async () => ({ modifiedCount: 1 }));

    const refunded = await VoucherService.refundUsages(["b1", "b2", "b3"], "SESSION");

    assert.equal(refunded, 3);
    assert.deepEqual(del.mock.calls[0].arguments, [["u1", "u2", "u3"], "SESSION"]);
    const calls = decrement.mock.calls.map((c) => [String(c.arguments[0]), c.arguments[1]]);
    assert.deepEqual(calls, [
      [String(v1), 2],
      [String(v2), 1],
    ]);
  });

  test("hoàn lượt thất bại (modifiedCount != 1) -> 409", async () => {
    mock.method(VoucherUsageRepository, "findByBookingIds", async () => [
      { _id: "u1", voucherId: new mongoose.Types.ObjectId() },
    ]);
    mock.method(VoucherUsageRepository, "deleteByIds", async () => {});
    mock.method(VoucherRepository, "decrementUsage", async () => ({ modifiedCount: 0 }));
    await rejectsWith(VoucherService.refundUsages(["b1"], null), 409, /hoàn lượt/);
  });
});

describe("VoucherService - khách hàng & quản trị", () => {
  test("listAvailableVouchers loại voucher user đã dùng", async () => {
    const a = makeVoucher();
    const b = makeVoucher();
    mock.method(VoucherRepository, "findAvailable", async () => [a, b]);
    mock.method(VoucherUsageRepository, "findVoucherIdsByUser", async () => [a._id]);
    const result = await VoucherService.listAvailableVouchers(USER);
    assert.deepEqual(result.map((v) => String(v._id)), [String(b._id)]);
  });

  test("createVoucher chỉ truyền các field được phép", async () => {
    const create = mock.method(VoucherRepository, "create", async (data) => data);
    await VoucherService.createVoucher({ code: "X", discountValue: 5, usedCount: 999, _id: "hack" });
    assert.deepEqual(create.mock.calls[0].arguments[0], { code: "X", discountValue: 5 });
  });

  test("updateVoucher: id sai -> 400; payload rỗng/không hợp lệ -> 400; không tồn tại -> 404", async () => {
    await rejectsWith(VoucherService.updateVoucher("abc", { code: "X" }), 400, /Mã voucher/);
    await rejectsWith(VoucherService.updateVoucher(ID, { usedCount: 1 }), 400, /ít nhất một trường/);
    mock.method(VoucherRepository, "findById", async () => null);
    await rejectsWith(VoucherService.updateVoucher(ID, { code: "X" }), 404);
  });

  test("updateVoucher áp dụng thay đổi và gọi save (để model validate)", async () => {
    const voucher = { code: "OLD", usedCount: 3 };
    mock.method(VoucherRepository, "findById", async () => voucher);
    const save = mock.method(VoucherRepository, "save", async (v) => v);
    const result = await VoucherService.updateVoucher(ID, { code: "NEW", usedCount: 0 });
    assert.equal(result.code, "NEW");
    assert.equal(result.usedCount, 3); // usedCount không nằm trong field cho phép
    assert.equal(save.mock.callCount(), 1);
  });

  test("deactivateVoucher: id sai -> 400; không có -> 404; thành công trả voucher", async () => {
    await rejectsWith(VoucherService.deactivateVoucher("abc"), 400);
    mock.method(VoucherRepository, "deactivateById", async () => null);
    await rejectsWith(VoucherService.deactivateVoucher(ID), 404);
    mock.method(VoucherRepository, "deactivateById", async () => ({ isActive: false }));
    assert.deepEqual(await VoucherService.deactivateVoucher(ID), { isActive: false });
  });
});

describe("ShowtimeService.listShowtimes", () => {
  test("movieId / roomId không hợp lệ -> 400", async () => {
    await rejectsWith(ShowtimeService.listShowtimes({ movieId: "x" }), 400, /Phim/);
    await rejectsWith(ShowtimeService.listShowtimes({ roomId: "x" }), 400, /Phòng/);
  });

  test("ngày không hợp lệ -> 400", async () => {
    await rejectsWith(ShowtimeService.listShowtimes({ date: "khong-phai-ngay" }), 400, /Ngày/);
  });

  test("lọc theo ngày tính theo giờ Việt Nam (UTC+7) với includePast", async () => {
    const find = mock.method(ShowtimeRepository, "findScheduled", async () => []);
    await ShowtimeService.listShowtimes({ movieId: ID, roomId: ID, date: "2026-12-25", includePast: true });
    const filter = find.mock.calls[0].arguments[0];
    assert.equal(filter.status, "scheduled");
    assert.equal(filter.movieId, ID);
    assert.equal(filter.roomId, ID);
    assert.equal(filter.startTime.$gte.toISOString(), "2026-12-24T17:00:00.000Z");
    assert.equal(filter.startTime.$lt.toISOString(), "2026-12-25T17:00:00.000Z");
  });

  test("mặc định ẩn suất đã chiếu: $gte không sớm hơn hiện tại", async () => {
    const find = mock.method(ShowtimeRepository, "findScheduled", async () => []);
    const before = Date.now();
    await ShowtimeService.listShowtimes({});
    const { $gte } = find.mock.calls[0].arguments[0].startTime;
    assert.ok($gte.getTime() >= before);
  });

  test("ngày trong quá khứ vẫn bị nâng lên 'bây giờ' khi không includePast", async () => {
    const find = mock.method(ShowtimeRepository, "findScheduled", async () => []);
    const before = Date.now();
    await ShowtimeService.listShowtimes({ date: "2020-01-01" });
    const range = find.mock.calls[0].arguments[0].startTime;
    assert.ok(range.$gte.getTime() >= before);
    assert.equal(range.$lt.toISOString(), "2020-01-01T17:00:00.000Z");
  });

  test("includePast không có ngày thì không đặt bộ lọc thời gian", async () => {
    const find = mock.method(ShowtimeRepository, "findScheduled", async () => []);
    await ShowtimeService.listShowtimes({ includePast: true });
    assert.ok(!("startTime" in find.mock.calls[0].arguments[0]));
  });
});

describe("ShowtimeService.getShowtime / cancelShowtime", () => {
  test("getShowtime: id sai -> 400, không có -> 404, có -> trả về", async () => {
    await rejectsWith(ShowtimeService.getShowtime("abc"), 400);
    mock.method(ShowtimeRepository, "findByIdWithDetails", async () => null);
    await rejectsWith(ShowtimeService.getShowtime(ID), 404);
    mock.method(ShowtimeRepository, "findByIdWithDetails", async () => ({ id: ID }));
    assert.deepEqual(await ShowtimeService.getShowtime(ID), { id: ID });
  });

  const fakeSession = () => {
    const session = { ended: false };
    session.withTransaction = async (cb) => cb();
    session.endSession = async () => {
      session.ended = true;
    };
    return session;
  };

  test("cancelShowtime: id sai -> 400", async () => {
    await rejectsWith(ShowtimeService.cancelShowtime("abc"), 400);
  });

  test("cancelShowtime: không tìm thấy -> 404 và luôn đóng session", async () => {
    const session = fakeSession();
    mock.method(mongoose, "startSession", async () => session);
    mock.method(ShowtimeRepository, "findById", async () => null);
    await rejectsWith(ShowtimeService.cancelShowtime(ID), 404);
    assert.ok(session.ended);
  });

  test("cancelShowtime: suất đã hủy -> 409", async () => {
    mock.method(mongoose, "startSession", async () => fakeSession());
    mock.method(ShowtimeRepository, "findById", async () => ({ status: "cancelled" }));
    await rejectsWith(ShowtimeService.cancelShowtime(ID), 409, /đã được hủy/);
  });

  test("cancelShowtime: hoàn voucher, hủy vé, hủy booking, hủy ghế rồi hủy suất", async () => {
    const calls = [];
    mock.method(mongoose, "startSession", async () => fakeSession());
    mock.method(ShowtimeRepository, "findById", async () => ({ status: "scheduled" }));
    mock.method(BookingRepository, "findActiveByShowtime", async () => [{ _id: "b1" }, { _id: "b2" }]);
    mock.method(VoucherService, "refundUsages", async (ids) => calls.push(["voucher", ids]));
    const tickets = (await import("../src/repositories/ticket.repository.js")).default;
    mock.method(tickets, "cancelValidByBookingIds", async (ids) => calls.push(["tickets", ids]));
    mock.method(BookingRepository, "cancelManyByIds", async () => ({ modifiedCount: 2 }));
    mock.method(ShowtimeSeatRepository, "cancelByShowtime", async () => calls.push(["seats"]));
    mock.method(ShowtimeRepository, "cancelScheduledById", async () => ({ _id: ID }));
    mock.method(ShowtimeRepository, "findByIdWithDetails", async () => ({ id: ID, status: "cancelled" }));

    const result = await ShowtimeService.cancelShowtime(ID);

    assert.deepEqual(calls, [["voucher", ["b1", "b2"]], ["tickets", ["b1", "b2"]], ["seats"]]);
    assert.equal(result.status, "cancelled");
  });

  test("cancelShowtime: số booking hủy được khác dự kiến -> 409", async () => {
    mock.method(mongoose, "startSession", async () => fakeSession());
    mock.method(ShowtimeRepository, "findById", async () => ({ status: "scheduled" }));
    mock.method(BookingRepository, "findActiveByShowtime", async () => [{ _id: "b1" }, { _id: "b2" }]);
    mock.method(VoucherService, "refundUsages", async () => 0);
    const tickets = (await import("../src/repositories/ticket.repository.js")).default;
    mock.method(tickets, "cancelValidByBookingIds", async () => {});
    mock.method(BookingRepository, "cancelManyByIds", async () => ({ modifiedCount: 1 }));
    await rejectsWith(ShowtimeService.cancelShowtime(ID), 409, /thay đổi/);
  });

  test("cancelShowtime: suất không có booking thì bỏ qua bước hoàn voucher/vé", async () => {
    mock.method(mongoose, "startSession", async () => fakeSession());
    mock.method(ShowtimeRepository, "findById", async () => ({ status: "scheduled" }));
    mock.method(BookingRepository, "findActiveByShowtime", async () => []);
    const refund = mock.method(VoucherService, "refundUsages", async () => 0);
    mock.method(ShowtimeSeatRepository, "cancelByShowtime", async () => {});
    mock.method(ShowtimeRepository, "cancelScheduledById", async () => ({ _id: ID }));
    mock.method(ShowtimeRepository, "findByIdWithDetails", async () => ({ id: ID }));
    await ShowtimeService.cancelShowtime(ID);
    assert.equal(refund.mock.callCount(), 0);
  });
});

describe("ShowtimeSeatService.getSeatMap", () => {
  const showtime = (overrides = {}) => ({
    status: "scheduled",
    startTime: new Date(Date.now() + 3 * HOUR),
    ...overrides,
  });
  const seat = (overrides = {}) => ({
    seatId: new mongoose.Types.ObjectId(),
    seatNumber: "A1",
    seatType: "normal",
    seatRow: 1,
    seatCol: 1,
    price: 80_000,
    status: "AVAILABLE",
    lockedBy: null,
    lockedUntil: null,
    ...overrides,
  });

  test("id sai -> 400; suất không có -> 404; đã hủy / đã bắt đầu -> 410", async () => {
    await rejectsWith(ShowtimeSeatService.getSeatMap({ showtimeId: "abc" }), 400);

    mock.method(ShowtimeRepository, "findById", async () => null);
    await rejectsWith(ShowtimeSeatService.getSeatMap({ showtimeId: ID }), 404);

    mock.method(ShowtimeRepository, "findById", async () => showtime({ status: "cancelled" }));
    await rejectsWith(ShowtimeSeatService.getSeatMap({ showtimeId: ID }), 410, /hủy/);

    mock.method(ShowtimeRepository, "findById", async () => showtime({ startTime: new Date(Date.now() - 1000) }));
    await rejectsWith(ShowtimeSeatService.getSeatMap({ showtimeId: ID }), 410, /bắt đầu/);
  });

  test("chưa có sơ đồ ghế -> 404", async () => {
    mock.method(ShowtimeRepository, "findById", async () => showtime());
    mock.method(ShowtimeSeatRepository, "findSeatsByShowtime", async () => []);
    await rejectsWith(ShowtimeSeatService.getSeatMap({ showtimeId: ID }), 404, /sơ đồ ghế/);
  });

  test("ghế LOCKED đã hết hạn hiển thị AVAILABLE; thống kê và sắp xếp đúng", async () => {
    mock.method(ShowtimeRepository, "findById", async () => showtime());
    mock.method(ShowtimeSeatRepository, "findSeatsByShowtime", async () => [
      seat({ seatNumber: "B1", seatRow: 2, seatCol: 1, status: "BOOKED" }),
      seat({ seatNumber: "A2", seatRow: 1, seatCol: 2, status: "LOCKED", lockedBy: "other", lockedUntil: new Date(Date.now() - 1000) }),
      seat({ seatNumber: "A1", seatRow: 1, seatCol: 1, status: "LOCKED", lockedBy: "other", lockedUntil: new Date(Date.now() + 60_000) }),
    ]);

    const result = await ShowtimeSeatService.getSeatMap({ showtimeId: ID });

    assert.deepEqual(result.seats.map((s) => s.seat_number), ["A1", "A2", "B1"]);
    assert.deepEqual(result.seats.map((s) => s.status), ["LOCKED", "AVAILABLE", "BOOKED"]);
    assert.deepEqual(result.summary, { total: 3, available: 1, locked: 1, booked: 1, cancelled: 0 });
    assert.equal(result.my_hold, null);
  });

  test("is_mine chỉ đúng với ghế đang LOCKED bởi chính user; không lộ lockedBy", async () => {
    mock.method(ShowtimeRepository, "findById", async () => showtime());
    mock.method(ShowtimeSeatRepository, "findSeatsByShowtime", async () => [
      seat({ seatNumber: "A1", seatCol: 1, status: "LOCKED", lockedBy: USER, lockedUntil: new Date(Date.now() + 60_000) }),
      seat({ seatNumber: "A2", seatCol: 2, status: "LOCKED", lockedBy: "someone-else", lockedUntil: new Date(Date.now() + 60_000) }),
      seat({ seatNumber: "A3", seatCol: 3, status: "LOCKED", lockedBy: USER, lockedUntil: new Date(Date.now() - 1000) }), // hết hạn
    ]);
    mock.method(BookingRepository, "findActivePendingByUserAndShowtime", async () => []);

    const { seats } = await ShowtimeSeatService.getSeatMap({ showtimeId: ID, userId: USER });

    assert.deepEqual(seats.map((s) => s.is_mine), [true, false, false]);
    assert.ok(seats.every((s) => !("lockedBy" in s) && !("locked_by" in s)));
  });

  test("khách chưa đăng nhập: is_mine luôn false và không truy vấn booking đang giữ", async () => {
    mock.method(ShowtimeRepository, "findById", async () => showtime());
    mock.method(ShowtimeSeatRepository, "findSeatsByShowtime", async () => [
      seat({ status: "LOCKED", lockedBy: USER, lockedUntil: new Date(Date.now() + 60_000) }),
    ]);
    const pending = mock.method(BookingRepository, "findActivePendingByUserAndShowtime", async () => []);

    const { seats } = await ShowtimeSeatService.getSeatMap({ showtimeId: ID });

    assert.equal(seats[0].is_mine, false);
    assert.equal(pending.mock.callCount(), 0);
  });

  test("my_hold trả hạn giữ = createdAt + 5 phút", async () => {
    const createdAt = new Date(Date.now() - 60_000);
    mock.method(ShowtimeRepository, "findById", async () => showtime());
    mock.method(ShowtimeSeatRepository, "findSeatsByShowtime", async () => [seat()]);
    mock.method(BookingRepository, "findActivePendingByUserAndShowtime", async () => [{ _id: "bk1", createdAt }]);

    const { my_hold } = await ShowtimeSeatService.getSeatMap({ showtimeId: ID, userId: USER });

    assert.equal(my_hold.booking_id, "bk1");
    assert.equal(my_hold.hold_expires_at.getTime(), createdAt.getTime() + SEAT_HOLD_DURATION_MS);
  });
});

describe("ShowtimeSeatService - ghế của booking, tạo ghế, dọn ghế hết hạn", () => {
  test("getBookingSeats: id sai -> 400, không có ghế -> 404, tính ticket_amount", async () => {
    await rejectsWith(ShowtimeSeatService.getBookingSeats({ bookingId: "x", userId: USER }), 400);

    mock.method(ShowtimeSeatRepository, "findSeatsByBooking", async () => []);
    await rejectsWith(ShowtimeSeatService.getBookingSeats({ bookingId: ID, userId: USER }), 404);

    mock.method(ShowtimeSeatRepository, "findSeatsByBooking", async () => [{ price: 80_000 }, { price: 120_000 }]);
    const result = await ShowtimeSeatService.getBookingSeats({ bookingId: ID, userId: USER });
    assert.equal(result.ticket_amount, 200_000);
    assert.equal(result.seats.length, 2);
  });

  test("createSeatsForShowtime sinh đúng số ghế, tên ghế, loại ghế VIP và giá", async () => {
    const upsert = mock.method(ShowtimeSeatRepository, "upsertManyForShowtime", async (docs) => ({
      upsertedCount: docs.length,
    }));
    const showtime = { _id: new mongoose.Types.ObjectId(), priceNormal: 80_000, priceVip: 120_000 };
    const room = { _id: new mongoose.Types.ObjectId(), rows: 3, seatsPerRow: 4, vipRows: [3] };

    const result = await ShowtimeSeatService.createSeatsForShowtime({ showtime, room, session: "S" });

    const docs = upsert.mock.calls[0].arguments[0];
    assert.equal(upsert.mock.calls[0].arguments[1], "S");
    assert.deepEqual(result, { created: 12, skipped: 0 });
    assert.equal(docs.length, 12);
    assert.equal(docs[0].seatNumber, "A1");
    assert.equal(docs[11].seatNumber, "C4");
    assert.ok(docs.slice(0, 8).every((d) => d.seatType === "normal" && d.price === 80_000));
    assert.ok(docs.slice(8).every((d) => d.seatType === "vip" && d.price === 120_000));
    assert.ok(docs.every((d) => d.status === "AVAILABLE" && d.lockedBy === null && d.bookingId === null));
    assert.equal(new Set(docs.map((d) => String(d.seatId))).size, 12); // seatId duy nhất
  });

  test("createSeatsForShowtime báo số ghế bị bỏ qua khi đã tồn tại", async () => {
    mock.method(ShowtimeSeatRepository, "upsertManyForShowtime", async () => ({ upsertedCount: 3 }));
    const result = await ShowtimeSeatService.createSeatsForShowtime({
      showtime: { _id: ID, priceNormal: 1, priceVip: 2 },
      room: { _id: ID, rows: 2, seatsPerRow: 2, vipRows: [] },
    });
    assert.deepEqual(result, { created: 3, skipped: 1 });
  });

  test("createSeatsForShowtime: phòng 0 ghế -> 400", async () => {
    await rejectsWith(
      ShowtimeSeatService.createSeatsForShowtime({
        showtime: { _id: ID, priceNormal: 1, priceVip: 2 },
        room: { _id: ID, rows: 0, seatsPerRow: 10, vipRows: [] },
      }),
      400,
      /chưa có ghế/
    );
  });

  test("hàng thứ 27 được đặt tên AA (nhãn dạng cột Excel)", async () => {
    const upsert = mock.method(ShowtimeSeatRepository, "upsertManyForShowtime", async (docs) => ({
      upsertedCount: docs.length,
    }));
    await ShowtimeSeatService.createSeatsForShowtime({
      showtime: { _id: ID, priceNormal: 1, priceVip: 2 },
      room: { _id: ID, rows: 28, seatsPerRow: 1, vipRows: [] },
    });
    const names = upsert.mock.calls[0].arguments[0].map((d) => d.seatNumber);
    assert.equal(names[25], "Z1");
    assert.equal(names[26], "AA1");
    assert.equal(names[27], "AB1");
  });

  test("releaseExpiredHolds: trả số ghế/booking và chỉ truyền cutoff = hold + grace", async () => {
    mock.method(ShowtimeSeatRepository, "releaseExpiredSeatsWithRefs", async () => ({ modifiedCount: 2, refs: [] }));
    const cancel = mock.method(BookingRepository, "cancelExpiredPendingBookings", async () => ({ modifiedCount: 1 }));
    const before = Date.now();

    const result = await ShowtimeSeatService.releaseExpiredHolds();

    assert.deepEqual(result, { releasedSeats: 2, cancelledBookings: 1 });
    const cutoff = cancel.mock.calls[0].arguments[0].getTime();
    const expected = before - SEAT_HOLD_DURATION_MS - 10_000;
    assert.ok(Math.abs(cutoff - expected) < 2000);
  });
});

describe("stats.service getRevenue - kiểm tra khoảng ngày (không cần DB)", () => {
  test("ngày không hợp lệ -> 400", async () => {
    await rejectsWith(getRevenue({ from: "abcd-ef-gh", to: "2026-01-01" }), 400, /Ngày không hợp lệ/);
    await rejectsWith(getRevenue({ from: "2026-01-01", to: "xxxx-xx-xx" }), 400, /Ngày không hợp lệ/);
  });

  test("from sau to -> 400", async () => {
    await rejectsWith(getRevenue({ from: "2026-02-01", to: "2026-01-01" }), 400, /từ 1 đến 366/);
  });

  test("khoảng vượt 366 ngày -> 400", async () => {
    await rejectsWith(getRevenue({ from: "2025-01-01", to: "2026-12-31" }), 400, /366/);
  });
});
