import assert from "node:assert/strict";
import test, { describe } from "node:test";
import AppError from "../src/utils/AppError.js";
import { pickFields } from "../src/utils/pickFields.js";
import { calculateDiscount, calculateTotals } from "../src/utils/pricing.js";
import {
  AuthServiceError,
  emailPattern,
  normalizeEmail,
  otpPattern,
  publicUser,
  requestBody,
  requireEmail,
} from "../src/utils/auth.js";
import {
  CANCEL_BEFORE_SHOWTIME_MS,
  HOLD_GRACE_MS,
  MAX_PENDING_BOOKINGS,
  MAX_SEATS_PER_BOOKING,
  SEAT_HOLD_DURATION_MS,
} from "../src/config/booking.js";

describe("utils/pricing - calculateDiscount", () => {
  test("giảm theo phần trăm và làm tròn", () => {
    assert.equal(calculateDiscount({ discountType: "percent", discountValue: 10 }, 100_000), 10_000);
    // 15% của 12_345 = 1851.75 -> 1852
    assert.equal(calculateDiscount({ discountType: "percent", discountValue: 15 }, 12_345), 1852);
  });

  test("phần trăm bị cắt trần bởi maxDiscountAmount", () => {
    const voucher = { discountType: "percent", discountValue: 50, maxDiscountAmount: 20_000 };
    assert.equal(calculateDiscount(voucher, 200_000), 20_000);
  });

  test("maxDiscountAmount = null thì không giới hạn", () => {
    const voucher = { discountType: "percent", discountValue: 50, maxDiscountAmount: null };
    assert.equal(calculateDiscount(voucher, 200_000), 100_000);
  });

  test("voucher cố định giảm đúng giá trị", () => {
    assert.equal(calculateDiscount({ discountType: "fixed", discountValue: 30_000 }, 100_000), 30_000);
  });

  test("không giảm quá tổng tiền đơn hàng", () => {
    assert.equal(calculateDiscount({ discountType: "fixed", discountValue: 500_000 }, 100_000), 100_000);
    assert.equal(calculateDiscount({ discountType: "percent", discountValue: 100 }, 80_000), 80_000);
  });

  test("tổng tiền <= 0 thì giảm 0", () => {
    assert.equal(calculateDiscount({ discountType: "fixed", discountValue: 10_000 }, 0), 0);
    assert.equal(calculateDiscount({ discountType: "fixed", discountValue: 10_000 }, -5), 0);
  });

  test("giá trị giảm âm không bao giờ cho kết quả âm", () => {
    assert.equal(calculateDiscount({ discountType: "fixed", discountValue: -10_000 }, 100_000), 0);
  });
});

describe("utils/pricing - calculateTotals", () => {
  test("tổng = vé + combo - giảm giá", () => {
    assert.deepEqual(
      calculateTotals({ ticketAmount: 200_000, comboAmount: 50_000, discountAmount: 25_000 }),
      { comboAmount: 50_000, discountAmount: 25_000, totalAmount: 225_000 }
    );
  });

  test("discountAmount mặc định là 0", () => {
    const totals = calculateTotals({ ticketAmount: 100_000, comboAmount: 0 });
    assert.equal(totals.discountAmount, 0);
    assert.equal(totals.totalAmount, 100_000);
  });
});

describe("utils/AppError", () => {
  test("mặc định status 400 và là instance của Error", () => {
    const error = new AppError("lỗi");
    assert.ok(error instanceof Error);
    assert.equal(error.message, "lỗi");
    assert.equal(error.status, 400);
    assert.equal(error.errors, undefined);
  });

  test("nhận status tùy chỉnh và danh sách errors", () => {
    const errors = [{ field: "email", message: "sai" }];
    const error = new AppError("Dữ liệu không hợp lệ", 422, { errors });
    assert.equal(error.status, 422);
    assert.deepEqual(error.errors, errors);
  });
});

describe("utils/pickFields", () => {
  test("chỉ giữ các field được phép và có mặt trong nguồn", () => {
    assert.deepEqual(pickFields({ a: 1, b: 2, c: 3 }, ["a", "c", "d"]), { a: 1, c: 3 });
  });

  test("giữ field có giá trị falsy (0, false, rỗng, null)", () => {
    assert.deepEqual(pickFields({ a: 0, b: false, c: "", d: null }, ["a", "b", "c", "d"]), {
      a: 0,
      b: false,
      c: "",
      d: null,
    });
  });

  test("nguồn không phải object thì trả về {}", () => {
    assert.deepEqual(pickFields(null, ["a"]), {});
    assert.deepEqual(pickFields(undefined, ["a"]), {});
    assert.deepEqual(pickFields("abc", ["a"]), {});
    assert.deepEqual(pickFields([1, 2], ["0"]), {});
  });

  test("bỏ qua field chỉ có trên prototype", () => {
    const source = Object.create({ role: "admin" });
    source.name = "A";
    assert.deepEqual(pickFields(source, ["name", "role"]), { name: "A" });
  });
});

describe("utils/auth", () => {
  test("normalizeEmail cắt khoảng trắng, hạ chữ thường, giá trị không phải chuỗi -> ''", () => {
    assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
    assert.equal(normalizeEmail(123), "");
    assert.equal(normalizeEmail(undefined), "");
  });

  test("requireEmail trả về email đã chuẩn hóa", () => {
    assert.equal(requireEmail(" A@B.vn "), "a@b.vn");
  });

  test("requireEmail ném AuthServiceError 400 với email sai", () => {
    for (const bad of ["", "abc", "a@b", "a b@c.com", null, 42, `${"a".repeat(250)}@b.co`]) {
      assert.throws(
        () => requireEmail(bad),
        (error) => error instanceof AuthServiceError && error.status === 400 && error.message === "Email không hợp lệ",
        `email ${String(bad).slice(0, 20)} phải bị từ chối`
      );
    }
  });

  test("AuthServiceError kế thừa AppError", () => {
    const error = new AuthServiceError(401, "x");
    assert.ok(error instanceof AppError);
    assert.equal(error.name, "AuthServiceError");
    assert.equal(error.status, 401);
  });

  test("otpPattern chỉ chấp nhận đúng 6 chữ số", () => {
    assert.ok(otpPattern.test("123456"));
    assert.ok(!otpPattern.test("12345"));
    assert.ok(!otpPattern.test("1234567"));
    assert.ok(!otpPattern.test("12345a"));
  });

  test("emailPattern", () => {
    assert.ok(emailPattern.test("a@b.co"));
    assert.ok(!emailPattern.test("a@b"));
  });

  test("requestBody chỉ nhận object thường", () => {
    const body = { a: 1 };
    assert.equal(requestBody(body), body);
    assert.deepEqual(requestBody(null), {});
    assert.deepEqual(requestBody([1]), {});
    assert.deepEqual(requestBody("x"), {});
  });

  test("publicUser không lộ mật khẩu và mặc định phone rỗng", () => {
    const user = publicUser({
      id: "1",
      name: "A",
      email: "a@b.co",
      role: "customer",
      password: "hash",
      createdAt: "2026-01-01",
    });
    assert.deepEqual(user, {
      id: "1",
      name: "A",
      email: "a@b.co",
      role: "customer",
      phone: "",
      createdAt: "2026-01-01",
    });
    assert.ok(!("password" in user));
  });
});

describe("config/booking", () => {
  test("các hằng số cấu hình đặt vé", () => {
    assert.equal(SEAT_HOLD_DURATION_MS, 5 * 60 * 1000);
    assert.equal(HOLD_GRACE_MS, 10 * 1000);
    assert.equal(MAX_SEATS_PER_BOOKING, 8);
    assert.equal(MAX_PENDING_BOOKINGS, 2);
    assert.equal(CANCEL_BEFORE_SHOWTIME_MS, 2 * 60 * 60 * 1000);
  });
});
