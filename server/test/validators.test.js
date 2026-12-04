import assert from "node:assert/strict";
import test, { describe, mock } from "node:test";
import { Joi, validate } from "../src/middlewares/validate.js";
import errorHandler from "../src/middlewares/errorHandler.js";
import notFound from "../src/middlewares/notFound.js";
import { requireCustomer, requireRole, optionalAuth } from "../src/middlewares/auth.js";
import AppError from "../src/utils/AppError.js";
import { idParamsSchema } from "../src/validators/common.js";
import {
  applyVoucherSchema,
  bookingIdParamsSchema,
  confirmBookingSchema,
  holdSeatsSchema,
  setCombosSchema,
} from "../src/validators/booking.validator.js";
import {
  createComboSchema,
  listCombosQuerySchema,
  updateComboSchema,
} from "../src/validators/combo.validator.js";
import {
  createShowtimeSchema,
  listShowtimesQuerySchema,
  updateShowtimeSchema,
} from "../src/validators/showtime.validator.js";
import { revenueQuerySchema } from "../src/validators/stats.validator.js";

const ID_A = "507f1f77bcf86cd799439011";
const ID_B = "507f1f77bcf86cd799439012";
const options = { abortEarly: false, stripUnknown: true, convert: true };
const future = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const res = () => ({
  statusCode: 200,
  body: undefined,
  headersSent: false,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

// Chạy middleware validate và trả về lỗi truyền cho next (nếu có)
const runValidate = (schema, req, source) => {
  let nextArg;
  let called = 0;
  validate(schema, source)(req, res(), (arg) => {
    called += 1;
    nextArg = arg;
  });
  assert.equal(called, 1, "next phải được gọi đúng 1 lần");
  return nextArg;
};

describe("middlewares/validate", () => {
  test("ném TypeError khi không truyền Joi schema", () => {
    assert.throws(() => validate({}), TypeError);
    assert.throws(() => validate(null), TypeError);
  });

  test("dữ liệu hợp lệ: gọi next() không lỗi, gán req.body và req.validated", () => {
    const schema = Joi.object({ name: Joi.string().trim().required(), age: Joi.number() });
    const req = { body: { name: "  An  ", age: "20" } };
    const error = runValidate(schema, req);
    assert.equal(error, undefined);
    assert.deepEqual(req.body, { name: "An", age: 20 });
    assert.deepEqual(req.validated.body, { name: "An", age: 20 });
  });

  test("loại bỏ field lạ (stripUnknown)", () => {
    const schema = Joi.object({ name: Joi.string() });
    const req = { body: { name: "An", isAdmin: true } };
    runValidate(schema, req);
    assert.deepEqual(req.body, { name: "An" });
  });

  test("dữ liệu sai: next(AppError 400) kèm danh sách errors tiếng Việt", () => {
    const schema = Joi.object({
      name: Joi.string().min(2).required().label("Tên"),
      age: Joi.number().label("Tuổi"),
    });
    const error = runValidate(schema, { body: { age: "abc" } });
    assert.ok(error instanceof AppError);
    assert.equal(error.status, 400);
    assert.equal(error.message, "Dữ liệu không hợp lệ");
    assert.equal(error.errors.length, 2); // abortEarly = false
    const byField = Object.fromEntries(error.errors.map((e) => [e.field, e.message]));
    assert.equal(byField.name, "Tên là bắt buộc");
    assert.equal(byField.age, "Tuổi phải là số");
  });

  test("source = query: không ghi đè req.body, lưu vào req.validated.query", () => {
    const schema = Joi.object({ page: Joi.number() });
    const req = { body: { keep: 1 }, query: { page: "3" } };
    runValidate(schema, req, "query");
    assert.deepEqual(req.body, { keep: 1 });
    assert.deepEqual(req.validated.query, { page: 3 });
  });

  test("source thiếu (req.params undefined) được coi là {}", () => {
    const schema = Joi.object({ id: Joi.string().required().label("Mã") });
    const error = runValidate(schema, {}, "params");
    assert.equal(error.status, 400);
    assert.equal(error.errors[0].field, "id");
  });

  test("validate nhiều nguồn liên tiếp giữ lại kết quả của nhau", () => {
    const req = { params: { id: ID_A }, body: { code: " abc " } };
    runValidate(idParamsSchema, req, "params");
    runValidate(applyVoucherSchema, req, "body");
    assert.equal(req.validated.params.id, ID_A);
    assert.equal(req.validated.body.code, "abc");
  });
});

describe("middlewares/errorHandler", () => {
  const withQuietConsole = (fn) => {
    const spy = mock.method(console, "error", () => {});
    try {
      return fn();
    } finally {
      spy.mock.restore();
    }
  };

  test("lỗi có status thì trả đúng status và message", () => {
    const response = res();
    errorHandler(new AppError("Không tìm thấy", 404), {}, response, () => assert.fail());
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, { success: false, message: "Không tìm thấy" });
  });

  test("lỗi không có status -> 500", () => {
    const response = res();
    withQuietConsole(() => errorHandler(new Error("boom"), {}, response, () => {}));
    assert.equal(response.statusCode, 500);
    assert.equal(response.body.success, false);
  });

  test("production không lộ chi tiết lỗi 500", () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const response = res();
      withQuietConsole(() => errorHandler(new Error("secret stack"), {}, response, () => {}));
      assert.equal(response.statusCode, 500);
      assert.equal(response.body.message, "Lỗi server nội bộ");
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  test("Mongoose ValidationError -> 400, gộp message", () => {
    const response = res();
    const error = Object.assign(new Error("x"), {
      name: "ValidationError",
      errors: { a: { message: "A sai" }, b: { message: "B sai" } },
    });
    errorHandler(error, {}, response, () => {});
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, "A sai; B sai");
  });

  test("CastError -> 400", () => {
    const response = res();
    errorHandler(Object.assign(new Error("x"), { name: "CastError" }), {}, response, () => {});
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, "Giá trị không hợp lệ");
  });

  test("lỗi trùng khóa Mongo (11000) -> 409", () => {
    const response = res();
    errorHandler(Object.assign(new Error("dup"), { code: 11000 }), {}, response, () => {});
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.message, "Dữ liệu đã tồn tại");
  });

  test("409 giữ conflictSeats; 4xx giữ errors", () => {
    const conflict = res();
    const error409 = new AppError("Ghế đã bị giữ", 409);
    error409.conflictSeats = ["A1", "A2"];
    errorHandler(error409, {}, conflict, () => {});
    assert.deepEqual(conflict.body.conflictSeats, ["A1", "A2"]);

    const invalid = res();
    const errors = [{ field: "x", message: "sai" }];
    errorHandler(new AppError("Dữ liệu không hợp lệ", 400, { errors }), {}, invalid, () => {});
    assert.deepEqual(invalid.body.errors, errors);
  });

  test("conflictSeats không bị lộ ở status khác 409", () => {
    const response = res();
    const error = new AppError("Bad", 400);
    error.conflictSeats = ["A1"];
    errorHandler(error, {}, response, () => {});
    assert.ok(!("conflictSeats" in response.body));
  });

  test("headersSent: chuyển lỗi cho handler mặc định của Express", () => {
    const response = res();
    response.headersSent = true;
    const error = new Error("late");
    let forwarded;
    errorHandler(error, {}, response, (arg) => {
      forwarded = arg;
    });
    assert.equal(forwarded, error);
    assert.equal(response.body, undefined);
  });

  test("notFound trả 404 'Route not found'", () => {
    const response = res();
    notFound({}, response);
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.body, { success: false, message: "Route not found" });
  });
});

describe("middlewares/auth - phân quyền", () => {
  test("requireRole: 401 khi chưa xác thực, 403 sai role, next khi đúng role", () => {
    const noUser = res();
    requireRole("admin")({}, noUser, () => assert.fail());
    assert.equal(noUser.statusCode, 401);

    const wrong = res();
    requireRole("admin")({ user: { role: "customer" } }, wrong, () => assert.fail());
    assert.equal(wrong.statusCode, 403);

    let called = false;
    requireRole("admin")({ user: { role: "admin" } }, res(), () => {
      called = true;
    });
    assert.ok(called);
  });

  test("requireCustomer: admin bị chặn 403, khách đi tiếp, chưa đăng nhập 401", () => {
    const noUser = res();
    requireCustomer({}, noUser, () => assert.fail());
    assert.equal(noUser.statusCode, 401);

    const admin = res();
    requireCustomer({ user: { role: "admin" } }, admin, () => assert.fail());
    assert.equal(admin.statusCode, 403);

    let called = false;
    requireCustomer({ user: { role: "customer" } }, res(), () => {
      called = true;
    });
    assert.ok(called);
  });

  test("optionalAuth: không có header Authorization thì đi tiếp như khách", () => {
    const req = { headers: {} };
    let called = false;
    optionalAuth(req, res(), () => {
      called = true;
    });
    assert.ok(called);
    assert.equal(req.user, undefined);
  });

  test("optionalAuth: token rác bị bỏ qua, vẫn đi tiếp như khách", async () => {
    process.env.ACCESS_TOKEN_SECRET ||= "test-secret";
    const req = { headers: { authorization: "Bearer not-a-jwt" } };
    await new Promise((resolve) => optionalAuth(req, res(), resolve));
    assert.equal(req.user, undefined);
  });
});

describe("validators/common + booking", () => {
  test("idParamsSchema chỉ nhận ObjectId hex 24 ký tự", () => {
    assert.equal(idParamsSchema.validate({ id: ID_A }, options).error, undefined);
    for (const bad of ["123", "zzzzzzzzzzzzzzzzzzzzzzzz", ID_A + "0", ""]) {
      assert.ok(idParamsSchema.validate({ id: bad }, options).error, `id ${bad} phải sai`);
    }
    assert.ok(idParamsSchema.validate({}, options).error);
  });

  test("bookingIdParamsSchema", () => {
    assert.equal(bookingIdParamsSchema.validate({ bookingId: ID_A }, options).error, undefined);
    assert.ok(bookingIdParamsSchema.validate({ bookingId: "x" }, options).error);
  });

  test("holdSeatsSchema: hợp lệ", () => {
    const { error } = holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: [ID_A, ID_B] }, options);
    assert.equal(error, undefined);
  });

  test("holdSeatsSchema: thiếu showtimeId / seatIds", () => {
    assert.ok(holdSeatsSchema.validate({ seatIds: [ID_A] }, options).error);
    assert.ok(holdSeatsSchema.validate({ showtimeId: ID_A }, options).error);
  });

  test("holdSeatsSchema: tối đa 8 ghế, 9 ghế bị từ chối", () => {
    const ids = (n) => Array.from({ length: n }, (_, i) => `507f1f77bcf86cd7994390${String(10 + i)}`);
    assert.equal(holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: ids(8) }, options).error, undefined);
    const { error } = holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: ids(9) }, options);
    assert.ok(error);
    assert.ok(error.details.some((d) => d.message === "Chỉ được chọn tối đa 8 ghế"));
  });

  test("holdSeatsSchema: ghế trùng (không phân biệt hoa/thường) bị từ chối", () => {
    const upper = ID_B.toUpperCase();
    const { error } = holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: [ID_B, upper] }, options);
    assert.ok(error);
    assert.ok(error.details.some((d) => d.message === "Danh sách ghế bị trùng"));
  });

  test("holdSeatsSchema: seatIds không phải mảng / phần tử không phải ObjectId", () => {
    assert.ok(holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: "abc" }, options).error);
    assert.ok(holdSeatsSchema.validate({ showtimeId: ID_A, seatIds: ["nope"] }, options).error);
  });

  test("setCombosSchema: hợp lệ, số lượng 1..20 nguyên", () => {
    const ok = { combos: [{ comboId: ID_A, quantity: 2 }] };
    assert.equal(setCombosSchema.validate(ok, options).error, undefined);
    assert.equal(setCombosSchema.validate({ combos: [] }, options).error, undefined);
    for (const quantity of [0, 21, 1.5, "x"]) {
      assert.ok(
        setCombosSchema.validate({ combos: [{ comboId: ID_A, quantity }] }, options).error,
        `quantity ${quantity} phải sai`
      );
    }
  });

  test("setCombosSchema: combo trùng và thiếu comboId bị từ chối", () => {
    const dup = { combos: [{ comboId: ID_A, quantity: 1 }, { comboId: ID_A.toUpperCase(), quantity: 2 }] };
    const { error } = setCombosSchema.validate(dup, options);
    assert.ok(error);
    assert.ok(error.details.some((d) => d.message === "Combo bị trùng trong danh sách"));
    assert.ok(setCombosSchema.validate({ combos: [{ quantity: 1 }] }, options).error);
    assert.ok(setCombosSchema.validate({}, options).error);
  });

  test("applyVoucherSchema: cắt khoảng trắng, bắt buộc, tối đa 40 ký tự", () => {
    const { value, error } = applyVoucherSchema.validate({ code: "  SALE10 " }, options);
    assert.equal(error, undefined);
    assert.equal(value.code, "SALE10");
    assert.ok(applyVoucherSchema.validate({}, options).error);
    assert.ok(applyVoucherSchema.validate({ code: "   " }, options).error);
    assert.ok(applyVoucherSchema.validate({ code: "x".repeat(41) }, options).error);
  });

  test("confirmBookingSchema: tên >= 2 ký tự, liên hệ bắt buộc", () => {
    const ok = confirmBookingSchema.validate(
      { customerName: " An ", customerContact: " 0901234567 " },
      options
    );
    assert.equal(ok.error, undefined);
    assert.equal(ok.value.customerName, "An");
    assert.equal(ok.value.customerContact, "0901234567");
    assert.ok(confirmBookingSchema.validate({ customerName: "A", customerContact: "x@y.co" }, options).error);
    assert.ok(confirmBookingSchema.validate({ customerName: "An" }, options).error);
    assert.ok(confirmBookingSchema.validate({ customerContact: "x@y.co" }, options).error);
  });
});

describe("validators/combo", () => {
  const valid = { name: "Combo 1", price: 79_000 };

  test("createComboSchema: tên và giá bắt buộc", () => {
    assert.equal(createComboSchema.validate(valid, options).error, undefined);
    assert.ok(createComboSchema.validate({ price: 1000 }, options).error);
    assert.ok(createComboSchema.validate({ name: "Combo 1" }, options).error);
  });

  test("createComboSchema: giá phải là số nguyên dương <= 10 triệu", () => {
    for (const price of [0, -1, 1.5, 10_000_001, "abc"]) {
      assert.ok(createComboSchema.validate({ ...valid, price }, options).error, `price ${price} phải sai`);
    }
    assert.equal(createComboSchema.validate({ ...valid, price: 10_000_000 }, options).error, undefined);
  });

  test("createComboSchema: tên 2..100 ký tự", () => {
    assert.ok(createComboSchema.validate({ ...valid, name: "A" }, options).error);
    assert.ok(createComboSchema.validate({ ...valid, name: "A".repeat(101) }, options).error);
  });

  test("imageUrl phải bắt đầu bằng http(s):// hoặc /, cho phép rỗng", () => {
    for (const imageUrl of ["https://x.com/a.png", "http://x.com/a.png", "/uploads/a.png", ""]) {
      assert.equal(createComboSchema.validate({ ...valid, imageUrl }, options).error, undefined, imageUrl);
    }
    for (const imageUrl of ["ftp://x.com/a.png", "javascript:alert(1)", "a.png"]) {
      assert.ok(createComboSchema.validate({ ...valid, imageUrl }, options).error, imageUrl);
    }
  });

  test("updateComboSchema: phải có ít nhất một trường", () => {
    assert.ok(updateComboSchema.validate({}, options).error);
    assert.equal(updateComboSchema.validate({ isActive: false }, options).error, undefined);
    assert.equal(updateComboSchema.validate({ price: 50_000 }, options).error, undefined);
  });

  test("updateComboSchema qua middleware: báo thiếu trường bằng tiếng Việt", () => {
    const error = runValidate(updateComboSchema, { body: {} });
    assert.equal(error.status, 400);
    assert.equal(error.errors[0].message, "Cần cung cấp ít nhất một trường để cập nhật");
  });

  test("listCombosQuerySchema ép all thành boolean", () => {
    assert.equal(listCombosQuerySchema.validate({ all: "true" }, options).value.all, true);
    assert.equal(listCombosQuerySchema.validate({ all: "false" }, options).value.all, false);
    assert.ok(listCombosQuerySchema.validate({ all: "maybe" }, options).error);
  });
});

describe("validators/showtime", () => {
  const valid = () => ({
    movieId: ID_A,
    roomId: ID_B,
    startTime: future(),
    priceNormal: 80_000,
    priceVip: 120_000,
  });

  test("createShowtimeSchema: hợp lệ", () => {
    assert.equal(createShowtimeSchema.validate(valid(), options).error, undefined);
  });

  test("createShowtimeSchema: giờ chiếu trong quá khứ bị từ chối", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    assert.ok(createShowtimeSchema.validate({ ...valid(), startTime: past }, options).error);
  });

  test("createShowtimeSchema: giờ không đúng ISO bị từ chối", () => {
    assert.ok(createShowtimeSchema.validate({ ...valid(), startTime: "ngày mai" }, options).error);
  });

  test("createShowtimeSchema: thiếu từng field bắt buộc", () => {
    for (const key of ["movieId", "roomId", "startTime", "priceNormal", "priceVip"]) {
      const payload = valid();
      delete payload[key];
      assert.ok(createShowtimeSchema.validate(payload, options).error, `thiếu ${key} phải sai`);
    }
  });

  test("createShowtimeSchema: giá phải > 0", () => {
    assert.ok(createShowtimeSchema.validate({ ...valid(), priceNormal: 0 }, options).error);
    assert.ok(createShowtimeSchema.validate({ ...valid(), priceVip: -1 }, options).error);
  });

  test("updateShowtimeSchema: cần ít nhất một trường, các trường đều tùy chọn", () => {
    assert.ok(updateShowtimeSchema.validate({}, options).error);
    assert.equal(updateShowtimeSchema.validate({ priceVip: 150_000 }, options).error, undefined);
    assert.ok(updateShowtimeSchema.validate({ priceVip: 0 }, options).error);
  });

  test("listShowtimesQuerySchema: date đúng dạng YYYY-MM-DD, includePast boolean", () => {
    const { value, error } = listShowtimesQuerySchema.validate(
      { movieId: ID_A, date: "2026-12-25", includePast: "true" },
      options
    );
    assert.equal(error, undefined);
    assert.equal(value.includePast, true);
    assert.ok(listShowtimesQuerySchema.validate({ date: "25/12/2026" }, options).error);
    assert.ok(listShowtimesQuerySchema.validate({ movieId: "x" }, options).error);
    assert.equal(listShowtimesQuerySchema.validate({}, options).error, undefined);
  });
});

describe("validators/stats", () => {
  test("revenueQuerySchema: from/to tùy chọn, đúng dạng ngày", () => {
    assert.equal(revenueQuerySchema.validate({}, options).error, undefined);
    assert.equal(revenueQuerySchema.validate({ from: "2026-01-01", to: "2026-01-31" }, options).error, undefined);
    assert.equal(revenueQuerySchema.validate({ from: "2026-01-01", to: "2026-01-01" }, options).error, undefined);
    assert.ok(revenueQuerySchema.validate({ from: "01-01-2026" }, options).error);
  });

  test("revenueQuerySchema: from sau to bị từ chối với message tiếng Việt", () => {
    const { error } = revenueQuerySchema.validate({ from: "2026-02-01", to: "2026-01-01" }, options);
    assert.ok(error);
    assert.equal(error.details[0].message, "«Từ ngày» phải trước hoặc bằng «Đến ngày»");
  });
});
