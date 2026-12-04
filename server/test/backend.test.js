import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import test from "node:test";
import app from "../app.js";
import {
  register,
  login,
  logout,
  refresh,
  getMe,
  verifyEmail,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
} from "../src/controllers/auth.controller.js";
import { createCatalogController } from "../src/controllers/catalog.controller.js";
import { requireRole, verifyToken } from "../src/middlewares/auth.js";
import bookingRoutes from "../src/routes/booking.route.js";
import movieRoutes from "../src/routes/movie.route.js";
import roomRoutes from "../src/routes/room.route.js";
import routes from "../src/routes/index.route.js";
import Combo from "../src/models/combo.model.js";
import Showtime from "../src/models/showtime.model.js";
import ShowtimeSeat from "../src/models/showtimeSeat.model.js";
import Ticket from "../src/models/ticket.model.js";
import Voucher from "../src/models/voucher.model.js";
import VoucherUsage from "../src/models/voucherUsage.model.js";
import Movie from "../src/models/movie.model.js";
import RefreshToken from "../src/models/refreshToken.model.js";
import Room from "../src/models/room.model.js";
import User from "../src/models/user.model.js";
import Booking from "../src/models/booking.model.js";
import authRoutes from "../src/routes/auth.route.js";
import BookingService from "../src/services/booking.service.js";
import VoucherService from "../src/services/voucher.service.js";
import BookingRepository from "../src/repositories/booking.repository.js";
import ShowtimeRepository from "../src/repositories/showtime.repository.js";
import ShowtimeSeatRepository from "../src/repositories/showtimeSeat.repository.js";
import TicketRepository from "../src/repositories/ticket.repository.js";
import VoucherRepository from "../src/repositories/voucher.repository.js";

const responseStub = () => ({
  statusCode: 200,
  body: undefined,
  cookies: [],
  clearedCookies: [],
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  cookie(name, value, options) {
    this.cookies.push({ name, value, options });
    return this;
  },
  clearCookie(name, options) {
    this.clearedCookies.push({ name, options });
    return this;
  },
});

test("health endpoint reports API readiness without database access", async () => {
  const server = app.listen(0);
  await once(server, "listening");
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok", message: "Thành công" });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test("auth endpoints reject missing or malformed request bodies", async () => {
  const registerResponse = responseStub();
  await register({ body: undefined }, registerResponse);
  assert.equal(registerResponse.statusCode, 400);

  const loginResponse = responseStub();
  await login({ body: null }, loginResponse);
  assert.equal(loginResponse.statusCode, 400);

});

test("TV1 authentication routes are wired", () => {
  const paths = authRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`);
  for (const endpoint of [
    "POST /register",
    "POST /login",
    "GET /me",
    "POST /verify-email",
    "POST /resend-otp",
    "POST /refresh",
    "POST /logout",
    "POST /forgot-password",
    "POST /verify-reset-otp",
    "POST /reset-password",
  ]) {
    assert.ok(paths.includes(endpoint), `Missing route ${endpoint}`);
  }
});

test("API route aggregator mounts the current API routers", () => {
  const mountedRoutes = [];
  routes({
    use(path, router) {
      mountedRoutes.push([path, router]);
    },
  });

  assert.deepEqual(
    mountedRoutes.map(([path]) => path),
    [
      "/api/auth",
      "/api/bookings",
      "/api/combos",
      "/api/vouchers",
      "/api/movies",
      "/api/rooms",
      "/api/showtimes",
      "/api/tickets",
      "/api/stats",
      "/api/uploads",
      "/api/profile",
    ],
  );
  const bookingEndpoints = bookingRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`);
  assert.deepEqual(bookingEndpoints, [
    "GET /my-tickets",
    "DELETE /my-tickets/:id",
    "GET /:bookingId",
    "PUT /hold",
    "GET /:bookingId/seats",
    "PUT /:bookingId/combos",
    "POST /:bookingId/voucher",
    "DELETE /:bookingId/voucher",
    "POST /:bookingId/confirm",
    "POST /:bookingId/cancel",
    "GET /:bookingId/tickets",
  ]);
});

test("my-ticket response adapts booking fields and status for the client", async () => {
  const previousListForUser = TicketRepository.listForUser;
  TicketRepository.listForUser = async () => ({
    total: 1,
    tickets: [{
      _id: "ticket-id",
      ticketCode: "TICKET-1",
      bookingId: {
        _id: "booking-id",
        status: "CONFIRMED",
        totalAmount: 120000,
        discountAmount: 10000,
        voucherCode: "MOVIE10",
        combos: [{ name: "Popcorn", quantity: 1, price: 25000 }],
      },
      showtimeId: { startTime: new Date("2030-01-01T10:00:00.000Z") },
    }],
  });

  try {
    const result = await BookingService.getMyTickets({
      userId: "507f1f77bcf86cd799439011",
      page: 1,
      limit: 100,
    });
    assert.equal(result.tickets[0].bookingId.status, "confirmed");
    assert.equal(result.tickets[0].bookingId.totalPrice, 120000);
    assert.equal(result.tickets[0].bookingId.discountAmount, 10000);
    assert.equal(result.tickets[0].bookingId.voucherCode, "MOVIE10");
    assert.deepEqual(result.tickets[0].bookingId.combos, [
      { name: "Popcorn", quantity: 1, price: 25000 },
    ]);
    assert.deepEqual(result.pagination, { page: 1, limit: 100, total: 1, pages: 1 });
    assert.ok(result.cancellationCutoffHours > 0);
  } finally {
    TicketRepository.listForUser = previousListForUser;
  }
});

test("confirmed booking cancellation releases seats, tickets, and voucher usage", async () => {
  const previous = {
    startSession: mongoose.startSession,
    findBookingForUser: BookingRepository.findBookingForUser,
    cancelConfirmedBooking: BookingRepository.cancelConfirmedBooking,
    findShowtime: ShowtimeRepository.findById,
    findSeatRefsByBooking: ShowtimeSeatRepository.findSeatRefsByBooking,
    releaseBookedSeats: ShowtimeSeatRepository.releaseBookedSeats,
    countUsedByBooking: TicketRepository.countUsedByBooking,
    cancelTickets: TicketRepository.cancelValidByBookingIds,
    refundVoucherUsages: VoucherService.refundUsages,
  };
  const calls = [];
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  });
  BookingRepository.findBookingForUser = async () => ({
    status: "CONFIRMED",
    showtimeId: "507f1f77bcf86cd799439012",
    voucherId: "507f1f77bcf86cd799439013",
  });
  BookingRepository.cancelConfirmedBooking = async () => ({ modifiedCount: 1 });
  ShowtimeRepository.findById = async () => ({
    startTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
  });
  ShowtimeSeatRepository.findSeatRefsByBooking = async () => [];
  ShowtimeSeatRepository.releaseBookedSeats = async () => calls.push("seats");
  TicketRepository.countUsedByBooking = async () => 0;
  TicketRepository.cancelValidByBookingIds = async () => calls.push("tickets");
  VoucherService.refundUsages = async () => {
    calls.push("voucher");
    return 1;
  };

  try {
    const result = await BookingService.cancelBooking({
      bookingId: "507f1f77bcf86cd799439011",
      userId: "507f1f77bcf86cd799439014",
    });
    assert.deepEqual(calls, ["seats", "tickets", "voucher"]);
    assert.equal(result.success, true);
  } finally {
    mongoose.startSession = previous.startSession;
    BookingRepository.findBookingForUser = previous.findBookingForUser;
    BookingRepository.cancelConfirmedBooking = previous.cancelConfirmedBooking;
    ShowtimeRepository.findById = previous.findShowtime;
    ShowtimeSeatRepository.findSeatRefsByBooking = previous.findSeatRefsByBooking;
    ShowtimeSeatRepository.releaseBookedSeats = previous.releaseBookedSeats;
    TicketRepository.countUsedByBooking = previous.countUsedByBooking;
    TicketRepository.cancelValidByBookingIds = previous.cancelTickets;
    VoucherService.refundUsages = previous.refundVoucherUsages;
  }
});

test("confirmed booking cancellation is rejected within the cutoff window", async () => {
  const previous = {
    startSession: mongoose.startSession,
    findBookingForUser: BookingRepository.findBookingForUser,
    findShowtime: ShowtimeRepository.findById,
    findSeatRefsByBooking: ShowtimeSeatRepository.findSeatRefsByBooking,
    releaseBookedSeats: ShowtimeSeatRepository.releaseBookedSeats,
  };
  let releasedSeats = false;
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  });
  BookingRepository.findBookingForUser = async () => ({
    status: "CONFIRMED",
    showtimeId: "507f1f77bcf86cd799439012",
  });
  ShowtimeSeatRepository.findSeatRefsByBooking = async () => [];
  ShowtimeRepository.findById = async () => ({
    startTime: new Date(Date.now() + 60 * 60 * 1000),
  });
  ShowtimeSeatRepository.releaseBookedSeats = async () => {
    releasedSeats = true;
  };

  try {
    await assert.rejects(
      BookingService.cancelBooking({
        bookingId: "507f1f77bcf86cd799439011",
        userId: "507f1f77bcf86cd799439014",
      }),
      { status: 409 },
    );
    assert.equal(releasedSeats, false);
  } finally {
    mongoose.startSession = previous.startSession;
    BookingRepository.findBookingForUser = previous.findBookingForUser;
    ShowtimeRepository.findById = previous.findShowtime;
    ShowtimeSeatRepository.findSeatRefsByBooking = previous.findSeatRefsByBooking;
    ShowtimeSeatRepository.releaseBookedSeats = previous.releaseBookedSeats;
  }
});

test("TV1 movie and room catalog routes are wired with admin-only room reads", () => {
  const routeEntries = (router) => router.stack
    .filter((layer) => layer.route)
    .map((layer) => `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`);
  const movieEndpoints = routeEntries(movieRoutes);
  const roomEndpoints = routeEntries(roomRoutes);
  for (const endpoint of ["GET /", "GET /:id", "POST /", "PUT /:id", "DELETE /:id"]) {
    assert.ok(movieEndpoints.includes(endpoint), `Missing movie route ${endpoint}`);
    assert.ok(roomEndpoints.includes(endpoint), `Missing room route ${endpoint}`);
  }
  const roomListRoute = roomRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/" && layer.route.methods.get,
  );
  const roomDetailRoute = roomRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/:id" && layer.route.methods.get,
  );
  assert.equal(roomListRoute.route.stack.length, 3);
  assert.equal(roomDetailRoute.route.stack.length, 3);
  assert.equal(roomListRoute.route.stack[0].name, "verifyToken");
  assert.equal(roomDetailRoute.route.stack[0].name, "verifyToken");
  for (const [router, methods] of [
    [movieRoutes, ["post", "put", "delete"]],
    [roomRoutes, ["get", "post", "put", "delete"]],
  ]) {
    for (const method of methods) {
      const protectedRoutes = router.stack.filter(
        (layer) => layer.route && layer.route.methods[method],
      );
      assert.ok(protectedRoutes.length > 0);
      for (const layer of protectedRoutes) {
        assert.equal(layer.route.stack[0].name, "verifyToken");
        assert.equal(layer.route.stack.length, 3);
      }
    }
  }
});

test("login blocks unverified email when verification is enabled", async () => {
  const previousEnabled = process.env.EMAIL_VERIFICATION_ENABLED;
  const previousFindOne = User.findOne;
  process.env.EMAIL_VERIFICATION_ENABLED = "true";
  const passwordHash = await bcrypt.hash("valid-password", 4);
  User.findOne = () => ({
    select: async () => ({
      id: "507f1f77bcf86cd799439011",
      email: "member@example.com",
      name: "Member",
      role: "member",
      isActive: true,
      emailVerified: false,
      passwordHash,
    }),
  });
  try {
    const response = responseStub();
    await login({ body: { email: "member@example.com", password: "valid-password" } }, response);
    assert.equal(response.statusCode, 403);
    assert.match(response.body.message, /xác thực email/);
  } finally {
    User.findOne = previousFindOne;
    if (previousEnabled === undefined) delete process.env.EMAIL_VERIFICATION_ENABLED;
    else process.env.EMAIL_VERIFICATION_ENABLED = previousEnabled;
  }
});

test("register, login, and current-user endpoints return successful response data", async () => {
  const previous = {
    emailVerification: process.env.EMAIL_VERIFICATION_ENABLED,
    accessSecret: process.env.ACCESS_TOKEN_SECRET,
    refreshSecret: process.env.REFRESH_TOKEN_SECRET,
    userExists: User.exists,
    userCreate: User.create,
    userFindOne: User.findOne,
    userFindById: User.findById,
    refreshCreate: RefreshToken.create,
  };
  const userId = "507f1f77bcf86cd799439011";
  let savedUser;
  let savedRefreshToken;
  process.env.EMAIL_VERIFICATION_ENABLED = "false";
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  User.exists = async () => null;
  User.create = async (data) => {
    savedUser = {
      ...data,
      _id: userId,
      id: userId,
      role: "member",
      isActive: true,
    };
    return savedUser;
  };
  User.findOne = () => ({ select: async () => savedUser });
  User.findById = async () => savedUser;
  RefreshToken.create = async (data) => {
    savedRefreshToken = data;
    return data;
  };
  try {
    const registration = responseStub();
    await register({
      body: { name: "Member One", email: " MEMBER@example.com ", password: "pass1234" },
    }, registration, (error) => { throw error; });
    assert.equal(registration.statusCode, 201);
    assert.deepEqual(registration.body.user, {
      id: userId,
      name: "Member One",
      email: "member@example.com",
      role: "member",
      phone: "",
      createdAt: undefined,
    });
    assert.equal(registration.body.user.passwordHash, undefined);
    assert.notEqual(savedUser.passwordHash, "pass1234");

    const loginResponse = responseStub();
    await login({
      body: { email: "member@example.com", password: "pass1234" },
    }, loginResponse, (error) => { throw error; });
    assert.equal(loginResponse.statusCode, 200);
    assert.equal(typeof loginResponse.body.accessToken, "string");
    assert.equal(loginResponse.body.refreshToken, undefined);
    assert.equal(loginResponse.cookies[0].name, "refreshToken");
    assert.equal(typeof loginResponse.cookies[0].value, "string");
    assert.equal(loginResponse.body.token, undefined);
    assert.equal(savedRefreshToken.userId, userId);

    const meResponse = responseStub();
    await getMe({ user: { id: userId } }, meResponse, (error) => { throw error; });
    assert.equal(meResponse.statusCode, 200);
    assert.deepEqual(meResponse.body.user, registration.body.user);
  } finally {
    User.exists = previous.userExists;
    User.create = previous.userCreate;
    User.findOne = previous.userFindOne;
    User.findById = previous.userFindById;
    RefreshToken.create = previous.refreshCreate;
    if (previous.emailVerification === undefined) delete process.env.EMAIL_VERIFICATION_ENABLED;
    else process.env.EMAIL_VERIFICATION_ENABLED = previous.emailVerification;
    if (previous.accessSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previous.accessSecret;
    if (previous.refreshSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
    else process.env.REFRESH_TOKEN_SECRET = previous.refreshSecret;
  }
});

test("email OTP verification succeeds once and locks after more than five wrong attempts", async () => {
  const previousFindOne = User.findOne;
  const otp = "428193";
  const verifiedUser = {
    emailVerified: false,
    emailOTP: createHash("sha256").update(otp).digest("hex"),
    emailOTPExpires: new Date(Date.now() + 60_000),
    emailOTPAttempts: 0,
    save: async () => {},
  };
  User.findOne = () => ({ select: async () => verifiedUser });
  try {
    const success = responseStub();
    await verifyEmail({ body: { email: "member@example.com", otp } }, success);
    assert.equal(success.statusCode, 200);
    assert.equal(verifiedUser.emailVerified, true);

    const attemptsUser = {
      emailVerified: false,
      emailOTP: createHash("sha256").update("000000").digest("hex"),
      emailOTPExpires: new Date(Date.now() + 60_000),
      emailOTPAttempts: 0,
      save: async () => {},
    };
    User.findOne = () => ({ select: async () => attemptsUser });
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      const response = responseStub();
      await verifyEmail({ body: { email: "member@example.com", otp: "111111" } }, response);
      assert.equal(response.statusCode, attempt <= 5 ? 400 : 429);
    }
    assert.ok(attemptsUser.emailOTPLockedUntil > new Date());
  } finally {
    User.findOne = previousFindOne;
  }
});

test("resend-email-OTP and forgot-password send OTPs without exposing them in responses", async () => {
  const previousEnabled = process.env.EMAIL_VERIFICATION_ENABLED;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpFrom = process.env.SMTP_FROM;
  const previousCreateTransport = nodemailer.createTransport;
  const previousFindOne = User.findOne;
  const sentMessages = [];
  const user = {
    email: "member@example.com",
    isActive: true,
    emailVerified: false,
    otpResendAt: new Date(Date.now() - 60_000),
    resetPasswordOTPResendAt: new Date(Date.now() - 60_000),
    save: async () => {},
  };
  process.env.EMAIL_VERIFICATION_ENABLED = "true";
  process.env.SMTP_HOST = "smtp.test";
  process.env.SMTP_FROM = "noreply@example.com";
  nodemailer.createTransport = () => ({
    sendMail: async (message) => { sentMessages.push(message); },
  });
  User.findOne = () => ({ select: async () => user });
  try {
    const resendResponse = responseStub();
    await resendOtp({ body: { email: user.email } }, resendResponse, (error) => { throw error; });
    assert.equal(resendResponse.statusCode, 200);
    assert.match(resendResponse.body.message, /OTP xác thực đã được gửi/);
    assert.equal(typeof user.emailOTP, "string");
    assert.equal(sentMessages.length, 1);
    assert.doesNotMatch(JSON.stringify(resendResponse.body), /\d{6}/);

    const forgotResponse = responseStub();
    await forgotPassword({ body: { email: user.email } }, forgotResponse, (error) => { throw error; });
    assert.equal(forgotResponse.statusCode, 200);
    assert.match(forgotResponse.body.message, /Nếu email thuộc tài khoản hợp lệ/);
    assert.equal(typeof user.resetPasswordOTP, "string");
    assert.equal(sentMessages.length, 2);
    assert.doesNotMatch(JSON.stringify(forgotResponse.body), /\d{6}/);
  } finally {
    User.findOne = previousFindOne;
    nodemailer.createTransport = previousCreateTransport;
    if (previousEnabled === undefined) delete process.env.EMAIL_VERIFICATION_ENABLED;
    else process.env.EMAIL_VERIFICATION_ENABLED = previousEnabled;
    if (previousSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = previousSmtpHost;
    if (previousSmtpFrom === undefined) delete process.env.SMTP_FROM;
    else process.env.SMTP_FROM = previousSmtpFrom;
  }
});

test("refresh rotates an expired session and logout revokes the current session", async () => {
  const previous = {
    accessSecret: process.env.ACCESS_TOKEN_SECRET,
    refreshSecret: process.env.REFRESH_TOKEN_SECRET,
    userFindById: User.findById,
    refreshFindOne: RefreshToken.findOne,
    refreshFindOneAndUpdate: RefreshToken.findOneAndUpdate,
    refreshCreate: RefreshToken.create,
    startSession: mongoose.startSession,
  };
  const userId = "507f1f77bcf86cd799439011";
  const oldTokenId = "507f1f77bcf86cd799439012";
  const user = { _id: userId, id: userId, name: "Member", email: "member@example.com", role: "member", isActive: true };
  const oldSession = { _id: oldTokenId, userId };
  let createdSessions = [];
  let revokedFilters = [];
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  const query = (value) => ({
    select() { return this; },
    session: async () => value,
  });
  User.findById = () => query(user);
  RefreshToken.findOne = () => query(oldSession);
  RefreshToken.findOneAndUpdate = async (filter) => {
    revokedFilters.push(filter);
    return oldSession;
  };
  RefreshToken.create = async (documents) => {
    createdSessions = documents;
    return documents;
  };
  mongoose.startSession = async () => ({
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  });
  try {
    const expiredAccess = jwt.sign(
      { id: userId, role: "member", tokenId: oldTokenId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: -1 },
    );
    const refreshToken = jwt.sign(
      { id: userId, tokenId: oldTokenId, tokenType: "refresh" },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: "7d" },
    );
    const refreshResponse = responseStub();
    await refresh({
      cookies: { refreshToken },
      headers: { authorization: `Bearer ${expiredAccess}` },
    }, refreshResponse, (error) => { throw error; });
    assert.equal(refreshResponse.statusCode, 200);
    assert.notEqual(jwt.decode(refreshResponse.body.accessToken).tokenId, oldTokenId);
    assert.equal(refreshResponse.body.refreshToken, undefined);
    assert.equal(createdSessions.length, 1);

    const currentTokenId = jwt.decode(refreshResponse.body.accessToken).tokenId;
    const logoutResponse = responseStub();
    await logout({
      cookies: { refreshToken: refreshResponse.cookies[0].value },
      user: { id: userId, tokenId: currentTokenId },
    }, logoutResponse, (error) => { throw error; });
    assert.equal(logoutResponse.statusCode, 200);
    assert.equal(logoutResponse.clearedCookies[0].name, "refreshToken");
    assert.equal(revokedFilters.length, 2);
  } finally {
    User.findById = previous.userFindById;
    RefreshToken.findOne = previous.refreshFindOne;
    RefreshToken.findOneAndUpdate = previous.refreshFindOneAndUpdate;
    RefreshToken.create = previous.refreshCreate;
    mongoose.startSession = previous.startSession;
    if (previous.accessSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previous.accessSecret;
    if (previous.refreshSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
    else process.env.REFRESH_TOKEN_SECRET = previous.refreshSecret;
  }
});

test("verified password-reset OTP changes the password and revokes existing sessions", async () => {
  const previousFindOne = User.findOne;
  const previousStartSession = mongoose.startSession;
  const previousUpdateMany = RefreshToken.updateMany;
  const otp = "275904";
  const user = {
    _id: "507f1f77bcf86cd799439011",
    email: "member@example.com",
    isActive: true,
    resetPasswordOTP: createHash("sha256").update(otp).digest("hex"),
    resetPasswordOTPExpires: new Date(Date.now() + 60_000),
    resetPasswordOTPAttempts: 0,
    resetPasswordVerified: false,
    save: async () => {},
  };
  User.findOne = () => ({ select: async () => user });
  try {
    const verifyResponse = responseStub();
    await verifyResetOtp({ body: { email: user.email, otp } }, verifyResponse);
    assert.equal(verifyResponse.statusCode, 200);
    assert.equal(user.resetPasswordVerified, true);

    let revokedFilter;
    RefreshToken.updateMany = async (filter) => {
      revokedFilter = filter;
      return { modifiedCount: 1 };
    };
    mongoose.startSession = async () => ({
      withTransaction: async (callback) => callback(),
      endSession: async () => {},
    });
    User.findOne = () => ({
      select() { return this; },
      session: async () => user,
    });
    const resetResponse = responseStub();
    await resetPassword({ body: { email: user.email, newPassword: "new-password" } }, resetResponse);
    assert.equal(resetResponse.statusCode, 200);
    assert.equal(typeof user.passwordHash, "string");
    assert.equal(user.resetPasswordVerified, false);
    assert.deepEqual(revokedFilter, { userId: user._id, revokedAt: null });
  } finally {
    User.findOne = previousFindOne;
    mongoose.startSession = previousStartSession;
    RefreshToken.updateMany = previousUpdateMany;
  }
});

test("movie list filters genres and showtimes using Vietnam day boundaries", async () => {
  let capturedFilter;
  let capturedShowtimeFilter;
  const fakeMovieModel = {
    find(filter) {
      capturedFilter = filter;
      return {
        sort() { return this; },
        skip() { return this; },
        limit: async () => [],
      };
    },
    countDocuments: async () => 0,
  };
  const { list } = createCatalogController(fakeMovieModel, "movies", ["title", "description"]);
  const response = responseStub();
  const previousDistinct = Showtime.distinct;
  Showtime.distinct = async (field, filter) => {
    assert.equal(field, "movieId");
    capturedShowtimeFilter = filter;
    return [];
  };
  try {
    await list({
      query: {
        search: "Star",
        genre: "Drama,Action",
        date: "2099-03-20",
        status: "nowShowing",
        page: "2",
        limit: "25",
      },
    }, response);
  } finally {
    Showtime.distinct = previousDistinct;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(capturedFilter.genre, { $in: ["Drama", "Action"] });
  assert.deepEqual(capturedShowtimeFilter, {
    status: "scheduled",
    startTime: {
      $gte: new Date("2099-03-19T17:00:00.000Z"),
      $lte: new Date("2099-03-20T16:59:59.999Z"),
    },
  });
  assert.deepEqual(capturedFilter._id, { $in: [] });
  assert.equal(capturedFilter.status, "nowShowing");
  assert.equal(response.body.pagination.page, 2);
  assert.equal(response.body.total, 0);
  assert.equal(response.body.totalPages, 0);
});

test("catalog deletion refuses movies and rooms that already have showtimes", async () => {
  const previousExists = Showtime.exists;
  Showtime.exists = async () => ({ _id: "507f1f77bcf86cd799439013" });
  try {
    for (const [type, id] of [
      ["movies", "507f1f77bcf86cd799439011"],
      ["rooms", "507f1f77bcf86cd799439012"],
    ]) {
      const item = { _id: id, isActive: true, save: async () => {} };
      const fakeModel = { findById: async () => item };
      const { remove } = createCatalogController(fakeModel, type, []);
      const response = responseStub();
      await remove({ params: { id } }, response);
      assert.equal(response.statusCode, 409);
      assert.equal(item.isActive, true);
    }
  } finally {
    Showtime.exists = previousExists;
  }
});

test("movie create, detail, update, and soft-delete return schema-compatible data", async () => {
  const previousShowtimeExists = Showtime.exists;
  const movieId = "507f1f77bcf86cd799439011";
  const movie = {
    _id: movieId,
    title: "Test Movie",
    genre: ["Drama"],
    description: "Test description",
    duration: 100,
    posterUrl: "https://example.com/poster.jpg",
    youtubeId: "video123",
    releaseDate: new Date("2026-12-01T00:00:00.000Z"),
    status: "comingSoon",
    isActive: true,
    save: async () => {},
  };
  const fakeMovieModel = {
    create: async (payload) => ({ ...payload, _id: movieId }),
    findOne: async () => movie,
    findById: async () => movie,
    findByIdAndUpdate: async (_id, payload) => ({ ...movie, ...payload }),
  };
  Showtime.exists = async () => null;
  try {
    const { create, getById, update, remove } = createCatalogController(
      fakeMovieModel,
      "movies",
      ["title", "description"],
    );
    const createResponse = responseStub();
    await create({
      body: {
        title: "Test Movie",
        genres: ["Drama", "Action"],
        description: "Test description",
        duration: 100,
        posterUrl: "https://example.com/poster.jpg",
        youtubeId: "video123",
        releaseDate: "2026-12-01",
        status: "comingSoon",
      },
    }, createResponse);
    assert.equal(createResponse.statusCode, 201);
    assert.deepEqual(createResponse.body.movie.genre, ["Drama", "Action"]);
    assert.equal(createResponse.body.movie.genres, undefined);

    const detailResponse = responseStub();
    await getById({ params: { id: movieId } }, detailResponse);
    assert.equal(detailResponse.statusCode, 200);
    assert.equal(detailResponse.body.movie.title, movie.title);

    const updateResponse = responseStub();
    await update({ params: { id: movieId }, body: { genres: ["Comedy"] } }, updateResponse);
    assert.equal(updateResponse.statusCode, 200);
    assert.deepEqual(updateResponse.body.movie.genre, ["Comedy"]);

    const deleteResponse = responseStub();
    await remove({ params: { id: movieId } }, deleteResponse);
    assert.equal(deleteResponse.statusCode, 200);
    assert.equal(movie.isActive, false);
  } finally {
    Showtime.exists = previousShowtimeExists;
  }
});

test("room list, detail, create, update, and soft-delete return expected responses", async () => {
  const previousShowtimeExists = Showtime.exists;
  const roomId = "507f1f77bcf86cd799439012";
  const room = {
    _id: roomId,
    name: "Room 1",
    rows: 4,
    seatsPerRow: 8,
    vipRows: [2],
    isActive: true,
    save: async () => {},
  };
  const listQuery = {
    sort() { return this; },
    skip() { return this; },
    limit: async () => [room],
  };
  const currentRoomQuery = Promise.resolve(room);
  currentRoomQuery.select = async () => room;
  const fakeRoomModel = {
    find: () => listQuery,
    countDocuments: async () => 1,
    findOne: async () => room,
    create: async (payload) => ({ ...payload, _id: roomId }),
    findById: () => currentRoomQuery,
    findByIdAndUpdate: async (_id, payload) => ({ ...room, ...payload }),
  };
  Showtime.exists = async () => null;
  try {
    const { list, getById, create, update, remove } = createCatalogController(
      fakeRoomModel,
      "rooms",
      ["name"],
    );
    const listResponse = responseStub();
    await list({ query: {}, user: { role: "admin" } }, listResponse);
    assert.equal(listResponse.statusCode, 200);
    assert.equal(listResponse.body.rooms.length, 1);
    assert.equal(listResponse.body.total, 1);
    assert.equal(listResponse.body.totalPages, 1);

    const detailResponse = responseStub();
    await getById({ params: { id: roomId }, user: { role: "admin" } }, detailResponse);
    assert.equal(detailResponse.statusCode, 200);
    assert.equal(detailResponse.body.room.rows, 4);

    const createResponse = responseStub();
    await create({
      body: { name: "Room 1", rows: 4, seatsPerRow: 8, vipRows: [2], isActive: true },
    }, createResponse);
    assert.equal(createResponse.statusCode, 201);
    assert.equal(createResponse.body.room.isActive, true);

    const updateResponse = responseStub();
    await update({
      params: { id: roomId },
      body: { rows: 5, vipRows: [2, 5], isActive: false },
    }, updateResponse);
    assert.equal(updateResponse.statusCode, 200);
    assert.equal(updateResponse.body.room.isActive, false);

    const deleteResponse = responseStub();
    await remove({ params: { id: roomId } }, deleteResponse);
    assert.equal(deleteResponse.statusCode, 200);
    assert.equal(room.isActive, false);
  } finally {
    Showtime.exists = previousShowtimeExists;
  }
});

test("room creation accepts the isActive field and rejects an invalid Vietnam date filter", async () => {
  const { create } = createCatalogController({
    create: async (payload) => payload,
  }, "rooms", ["name"]);
  const response = responseStub();
  await create({
    body: { name: "Room 1", rows: 4, seatsPerRow: 8, vipRows: [2], isActive: false },
  }, response);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.room.isActive, false);

  const listResponse = responseStub();
  const { list } = createCatalogController({}, "movies", ["title"]);
  await list({ query: { date: "2026-02-31" } }, listResponse);
  assert.equal(listResponse.statusCode, 400);
});

test("authentication middleware rejects missing tokens and non-admin access", async () => {
  const missingTokenResponse = responseStub();
  await verifyToken({ headers: {} }, missingTokenResponse, () => {
    assert.fail("next must not be called without a token");
  });
  assert.equal(missingTokenResponse.statusCode, 401);

  const memberResponse = responseStub();
  requireRole("admin")({ user: { role: "member" } }, memberResponse, () => {
    assert.fail("next must not be called for a member");
  });
  assert.equal(memberResponse.statusCode, 403);
});

test("authentication middleware accepts only the current access token for an active session", async () => {
  const previousSecret = process.env.ACCESS_TOKEN_SECRET;
  const previousFindById = User.findById;
  const previousFindOne = RefreshToken.findOne;
  const userId = "507f1f77bcf86cd799439011";
  const currentTokenId = "507f1f77bcf86cd799439012";
  const previousTokenId = "507f1f77bcf86cd799439013";
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  try {
    const currentAccess = jwt.sign(
      { id: userId, role: "member", tokenId: currentTokenId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "5m" },
    );
    const previousAccess = jwt.sign(
      { id: userId, role: "member", tokenId: previousTokenId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "5m" },
    );
    User.findById = () => ({
      select: async () => ({ _id: userId, id: userId, role: "member", isActive: true }),
    });
    RefreshToken.findOne = async (filter) => (
      filter._id === currentTokenId
      && filter.userId === userId
      && filter.revokedAt === null
        ? { _id: currentTokenId }
        : null
    );

    const currentResponse = responseStub();
    const currentRequest = {
      headers: { authorization: `Bearer ${currentAccess}` },
    };
    let currentNextCalled = false;
    await verifyToken(currentRequest, currentResponse, () => {
      currentNextCalled = true;
    });
    assert.equal(currentNextCalled, true);
    assert.equal(currentResponse.statusCode, 200);
    assert.equal(currentRequest.user.id, userId);
    assert.equal(currentRequest.user._id, userId);

    const previousResponse = responseStub();
    let previousNextCalled = false;
    await verifyToken({
      headers: { authorization: `Bearer ${previousAccess}` },
    }, previousResponse, () => {
      previousNextCalled = true;
    });
    assert.equal(previousNextCalled, false);
    assert.equal(previousResponse.statusCode, 401);
    assert.match(previousResponse.body.message, /đã bị thu hồi/);
  } finally {
    User.findById = previousFindById;
    RefreshToken.findOne = previousFindOne;
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});

test("refresh and logout reject missing or invalid refresh tokens", async () => {
  const previousAccessSecret = process.env.ACCESS_TOKEN_SECRET;
  const previousSecret = process.env.REFRESH_TOKEN_SECRET;
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  try {
    const missingAccessResponse = responseStub();
    await refresh({
      cookies: { refreshToken: "present-refresh-token" },
      headers: {},
    }, missingAccessResponse);
    assert.equal(missingAccessResponse.statusCode, 401);
    assert.match(missingAccessResponse.body.message, /access token đã hết hạn/);

    const expiredAccess = jwt.sign(
      { id: "507f1f77bcf86cd799439011", role: "member" },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: -1 },
    );
    for (const handler of [refresh, logout]) {
      const missingResponse = responseStub();
      await handler({ body: {} }, missingResponse, (error) => { throw error; });
      assert.equal(missingResponse.statusCode, 400);

      const invalidResponse = responseStub();
      await handler({
        cookies: { refreshToken: "invalid-token" },
        headers: { authorization: `Bearer ${expiredAccess}` },
      }, invalidResponse, (error) => { throw error; });
      assert.equal(invalidResponse.statusCode, 401);
    }
  } finally {
    if (previousAccessSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previousAccessSecret;
    if (previousSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
    else process.env.REFRESH_TOKEN_SECRET = previousSecret;
  }
});

test("refresh refuses to issue a token while the access token is still valid", async () => {
  const previousSecret = process.env.ACCESS_TOKEN_SECRET;
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  try {
    const activeAccess = jwt.sign(
      { id: "507f1f77bcf86cd799439011", role: "member" },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "1m" },
    );
    const response = responseStub();
    await refresh({
      cookies: { refreshToken: "not-used-before-access-expiry" },
      headers: { authorization: `Bearer ${activeAccess}` },
    }, response);
    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /chưa hết hạn/);
  } finally {
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});

test("access middleware does not accept a refresh token", async () => {
  const previousSecret = process.env.ACCESS_TOKEN_SECRET;
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  try {
    const refreshToken = jwt.sign(
      {
        id: "507f1f77bcf86cd799439011",
        tokenId: "507f1f77bcf86cd799439012",
        tokenType: "refresh",
      },
      process.env.ACCESS_TOKEN_SECRET,
    );
    const response = responseStub();
    await verifyToken({ headers: { authorization: `Bearer ${refreshToken}` } }, response, () => {
      assert.fail("next must not be called with a refresh token");
    });
    assert.equal(response.statusCode, 401);
  } finally {
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previousSecret;
  }
});

test("schema models reject invalid catalog, voucher, showtime, and booking values", async () => {
  const movie = new Movie({ title: "Test", genre: [], duration: 0 });
  await assert.rejects(movie.validate(), { name: "ValidationError" });

  const room = new Room({ name: "Room", rows: 0, seatsPerRow: 12 });
  await assert.rejects(room.validate(), { name: "ValidationError" });
  const invalidVipRows = new Room({ name: "VIP Room", rows: 2, seatsPerRow: 12, vipRows: [3] });
  await assert.rejects(invalidVipRows.validate(), { name: "ValidationError" });

  const voucher = new Voucher({
    code: "INVALID",
    discountType: "percent",
    discountValue: 101,
    startDate: new Date(),
    endDate: new Date(Date.now() + 60_000),
    usageLimit: 10,
  });
  await assert.rejects(voucher.validate(), { name: "ValidationError" });

  const uncappedVoucher = new Voucher({
    code: "HAI20",
    discountType: "percent",
    discountValue: 20,
    startDate: new Date(),
    endDate: new Date(Date.now() + 60_000),
    usageLimit: 10,
  });
  await uncappedVoucher.validate();
  assert.equal(uncappedVoucher.maxDiscountAmount, null);

  const invalidVoucherCode = new Voucher({
    code: "MÃ CHO PHIM HÀI",
    discountType: "fixed",
    discountValue: 100,
    startDate: new Date(),
    endDate: new Date(Date.now() + 60_000),
    usageLimit: 10,
  });
  await assert.rejects(invalidVoucherCode.validate(), { name: "ValidationError" });

  const showtime = new Showtime({
    movieId: "507f1f77bcf86cd799439011",
    roomId: "507f1f77bcf86cd799439012",
    startTime: new Date("2026-01-02T10:00:00Z"),
    endTime: new Date("2026-01-02T09:00:00Z"),
    priceNormal: 100,
    priceVip: 200,
  });
  const previousMovieFindById = Movie.findById;
  Movie.findById = () => ({ select: async () => null });
  try {
    await assert.rejects(showtime.validate(), { name: "ValidationError" });
  } finally {
    Movie.findById = previousMovieFindById;
  }

  const booking = new Booking({
    userId: "507f1f77bcf86cd799439011",
    showtimeId: "507f1f77bcf86cd799439012",
    ticketAmount: -1,
    totalAmount: 0,
  });
  await assert.rejects(booking.validate(), { name: "ValidationError" });

  const seat = new ShowtimeSeat({
    showtimeId: "507f1f77bcf86cd799439012",
    roomId: "507f1f77bcf86cd799439014",
    seatId: "507f1f77bcf86cd799439015",
    seatNumber: "A1",
    seatType: "normal",
    seatRow: 1,
    seatCol: 1,
    price: 100,
    status: "BOOKED",
    lockedBy: "507f1f77bcf86cd799439011",
    bookingId: "507f1f77bcf86cd799439013",
  });
  await seat.validate();

  const invalidTotals = new Booking({
    userId: "507f1f77bcf86cd799439011",
    showtimeId: "507f1f77bcf86cd799439012",
    ticketAmount: 100,
    comboAmount: 0,
    discountAmount: 10,
    totalAmount: 95,
  });
  await assert.rejects(invalidTotals.validate(), { name: "ValidationError" });

  const validBooking = new Booking({
    userId: "507f1f77bcf86cd799439011",
    showtimeId: "507f1f77bcf86cd799439012",
    ticketAmount: 100,
    comboAmount: 0,
    discountAmount: 0,
    totalAmount: 100,
  });
  await validBooking.validate();

  assert.equal(RefreshToken.schema.path("tokenHash").options.select, false);
  assert.equal(User.schema.path("emailOTP").options.select, false);
  assert.equal(RefreshToken.collection.collectionName, "refreshtokens");
  assert.equal(Voucher.collection.collectionName, "vouchers");
  assert.equal(ShowtimeSeat.collection.collectionName, "showtimeseats");
  assert.equal(VoucherUsage.collection.collectionName, "voucherusages");
  assert.equal(Ticket.collection.collectionName, "tickets");
  assert.equal(Combo.collection.collectionName, "combos");
  assert.equal(Booking.collection.collectionName, "bookings");
  assert.equal(Showtime.collection.collectionName, "showtimes");
});
