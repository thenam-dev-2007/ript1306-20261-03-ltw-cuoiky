import assert from "node:assert/strict";
import { once } from "node:events";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import test from "node:test";
import { login, logout, refresh } from "../src/controllers/auth.controller.js";
import authRoutes from "../src/routes/auth.route.js";
import RefreshToken from "../src/models/refreshToken.model.js";
import User from "../src/models/user.model.js";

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

test("login issues the refresh token only as an HttpOnly cookie", async () => {
  const previous = {
    verification: process.env.EMAIL_VERIFICATION_ENABLED,
    accessSecret: process.env.ACCESS_TOKEN_SECRET,
    refreshSecret: process.env.REFRESH_TOKEN_SECRET,
    findOne: User.findOne,
    refreshCreate: RefreshToken.create,
  };
  const userId = "507f1f77bcf86cd799439011";
  const user = {
    _id: userId,
    id: userId,
    name: "Member",
    email: "member@example.com",
    role: "member",
    isActive: true,
    emailVerified: true,
    passwordHash: await bcrypt.hash("valid-password", 4),
  };
  process.env.EMAIL_VERIFICATION_ENABLED = "false";
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  User.findOne = () => ({ select: async () => user });
  RefreshToken.create = async (data) => data;

  try {
    const response = responseStub();
    await login({ body: { email: user.email, password: "valid-password" } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(typeof response.body.accessToken, "string");
    assert.equal(response.body.refreshToken, undefined);
    assert.equal(response.cookies.length, 1);
    assert.equal(response.cookies[0].name, "refreshToken");
    assert.equal(response.cookies[0].value.split(".").length, 3);
    assert.equal(response.cookies[0].options.httpOnly, true);
    assert.equal(response.cookies[0].options.path, "/api/auth");
    assert.ok(response.cookies[0].options.maxAge > 0);
  } finally {
    User.findOne = previous.findOne;
    RefreshToken.create = previous.refreshCreate;
    if (previous.verification === undefined) delete process.env.EMAIL_VERIFICATION_ENABLED;
    else process.env.EMAIL_VERIFICATION_ENABLED = previous.verification;
    if (previous.accessSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previous.accessSecret;
    if (previous.refreshSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
    else process.env.REFRESH_TOKEN_SECRET = previous.refreshSecret;
  }
});

test("refresh rotates its cookie and logout clears it", async () => {
  const previous = {
    accessSecret: process.env.ACCESS_TOKEN_SECRET,
    refreshSecret: process.env.REFRESH_TOKEN_SECRET,
    findById: User.findById,
    refreshFindOne: RefreshToken.findOne,
    refreshFindOneAndUpdate: RefreshToken.findOneAndUpdate,
    refreshCreate: RefreshToken.create,
    startSession: mongoose.startSession,
  };
  const userId = "507f1f77bcf86cd799439011";
  const oldTokenId = "507f1f77bcf86cd799439012";
  const user = {
    _id: userId,
    id: userId,
    name: "Member",
    email: "member@example.com",
    role: "member",
    isActive: true,
  };
  const oldSession = { _id: oldTokenId, userId };
  let createdSessions = [];
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  const query = (value) => ({
    select() { return this; },
    session: async () => value,
  });
  User.findById = () => query(user);
  RefreshToken.findOne = () => query(oldSession);
  RefreshToken.findOneAndUpdate = async () => oldSession;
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
    const oldRefreshToken = jwt.sign(
      { id: userId, tokenId: oldTokenId, tokenType: "refresh" },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: "7d" },
    );
    const refreshResponse = responseStub();
    await refresh({
      cookies: { refreshToken: oldRefreshToken },
      headers: { authorization: `Bearer ${expiredAccess}` },
    }, refreshResponse);

    assert.equal(refreshResponse.statusCode, 200);
    assert.equal(refreshResponse.body.refreshToken, undefined);
    assert.notEqual(jwt.decode(refreshResponse.body.accessToken).tokenId, oldTokenId);
    assert.equal(refreshResponse.cookies[0].name, "refreshToken");
    assert.equal(createdSessions.length, 1);

    const logoutResponse = responseStub();
    await logout({
      cookies: { refreshToken: refreshResponse.cookies[0].value },
      user: {
        id: userId,
        tokenId: jwt.decode(refreshResponse.body.accessToken).tokenId,
      },
    }, logoutResponse);
    assert.equal(logoutResponse.statusCode, 200);
    assert.equal(logoutResponse.clearedCookies[0].name, "refreshToken");
  } finally {
    User.findById = previous.findById;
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

test("refresh and logout routes enforce a trusted browser origin", () => {
  for (const routePath of ["/refresh", "/logout"]) {
    const route = authRoutes.stack.find(
      (layer) => layer.route && layer.route.path === routePath,
    );
    assert.ok(route);
    assert.ok(route.route.stack.some((layer) => layer.name === "requireTrustedOrigin"));
  }
});
