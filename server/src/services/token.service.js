import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import {
  createRefreshToken,
  findRefreshToken,
  findUserById,
  revokeRefreshToken,
  withTransaction,
} from "../repositories/auth.repository.js";
import { AuthServiceError, publicUser, requestBody } from "../utils/auth.js";

const accessTokenSecret = () =>
  process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET;
const refreshTokenSecret = () => process.env.REFRESH_TOKEN_SECRET;
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const tokenExpiryDate = (token) => new Date(jwt.decode(token).exp * 1000);

const createTokenPair = (
  user,
  tokenId = new mongoose.Types.ObjectId().toString(),
) => {
  const accessSecret = accessTokenSecret();
  const refreshSecret = refreshTokenSecret();
  if (!accessSecret || !refreshSecret) {
    throw new Error(
      "Missing ACCESS_TOKEN_SECRET or REFRESH_TOKEN_SECRET environment variable",
    );
  }

  const accessToken = jwt.sign(
    { id: user.id, role: user.role, tokenId },
    accessSecret,
    {
      expiresIn:
        process.env.ACCESS_TOKEN_EXPIRY || process.env.JWT_EXPIRES_IN || "1d",
    },
  );
  const refreshToken = jwt.sign(
    { id: user.id, tokenId, tokenType: "refresh" },
    refreshSecret,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d" },
  );
  return { accessToken, refreshToken, tokenId };
};

const issueLoginTokens = async (user) => {
  const tokens = createTokenPair(user);
  await createRefreshToken({
    _id: tokens.tokenId,
    userId: user._id,
    tokenHash: hashToken(tokens.refreshToken),
    expiresAt: tokenExpiryDate(tokens.refreshToken),
  });
  return tokens;
};

const verifyExpiredAccessToken = (authorization) => {
  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new AuthServiceError(
      401,
      "Cần gửi access token đã hết hạn trong Authorization: Bearer header",
    );
  }
  const secret = accessTokenSecret();
  if (!secret)
    throw new Error("Missing ACCESS_TOKEN_SECRET environment variable");

  const token = authorization.slice(7);
  try {
    jwt.verify(token, secret);
    throw new AuthServiceError(
      409,
      "Access token chưa hết hạn, chưa thể cấp token mới",
    );
  } catch (error) {
    if (error instanceof AuthServiceError) throw error;
    if (error.name !== "TokenExpiredError") {
      throw new AuthServiceError(401, "Access token không hợp lệ");
    }
  }

  let payload;
  try {
    payload = jwt.verify(token, secret, { ignoreExpiration: true });
  } catch {
    throw new AuthServiceError(401, "Access token không hợp lệ");
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    typeof payload.id !== "string" ||
    !["member", "admin"].includes(payload.role) ||
    !mongoose.isValidObjectId(payload.tokenId) ||
    !Number.isFinite(payload.exp) ||
    payload.exp * 1000 > Date.now() ||
    payload.tokenType === "refresh"
  ) {
    throw new AuthServiceError(401, "Access token hết hạn không hợp lệ");
  }
  return payload;
};

const verifyRefreshToken = (refreshToken) => {
  const secret = refreshTokenSecret();
  if (!secret)
    throw new Error("Missing REFRESH_TOKEN_SECRET environment variable");
  let payload;
  try {
    payload = jwt.verify(refreshToken, secret);
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      throw new AuthServiceError(
        401,
        "Refresh token không hợp lệ hoặc đã hết hạn",
      );
    }
    throw error;
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    payload.tokenType !== "refresh" ||
    typeof payload.id !== "string" ||
    !mongoose.isValidObjectId(payload.tokenId)
  ) {
    throw new AuthServiceError(401, "Refresh token không hợp lệ");
  }
  return payload;
};

const refresh = async (body, authorization) => {
  const { refreshToken } = requestBody(body);
  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new AuthServiceError(400, "Vui lòng cung cấp refreshToken");
  }
  const accessPayload = verifyExpiredAccessToken(authorization);
  const payload = verifyRefreshToken(refreshToken);
  if (payload.id !== accessPayload.id) {
    throw new AuthServiceError(
      401,
      "Access token và refresh token không thuộc cùng tài khoản",
    );
  }
  if (payload.tokenId !== accessPayload.tokenId) {
    throw new AuthServiceError(
      401,
      "Access token và refresh token không thuộc cùng phiên đăng nhập",
    );
  }

  const oldHash = hashToken(refreshToken);
  return withTransaction(async (session) => {
    const currentToken = await findRefreshToken(
      {
        _id: payload.tokenId,
        userId: payload.id,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { includeTokenHash: true, session },
    );
    if (!currentToken) {
      throw new AuthServiceError(
        401,
        "Refresh token đã bị thu hồi hoặc đã được sử dụng",
      );
    }

    const user = await findUserById(payload.id, {
      select: "_id name email role isActive",
      session,
    });
    if (!user || !user.isActive) {
      throw new AuthServiceError(
        401,
        "Tài khoản không tồn tại hoặc đã bị khóa",
      );
    }

    const revokedToken = await revokeRefreshToken(
      {
        _id: currentToken._id,
        tokenHash: oldHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      session,
    );
    if (!revokedToken)
      throw new AuthServiceError(401, "Refresh token đã được sử dụng");

    const tokens = createTokenPair(user);
    await createRefreshToken(
      {
        _id: tokens.tokenId,
        userId: user._id,
        tokenHash: hashToken(tokens.refreshToken),
        expiresAt: tokenExpiryDate(tokens.refreshToken),
      },
      session,
    );
    return { ...tokens, user: publicUser(user) };
  });
};

const logout = async (body, currentUser) => {
  const { refreshToken } = requestBody(body);
  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new AuthServiceError(400, "Vui lòng cung cấp refreshToken");
  }
  const payload = verifyRefreshToken(refreshToken);
  if (
    !currentUser ||
    payload.id !== currentUser.id ||
    payload.tokenId !== currentUser.tokenId
  ) {
    throw new AuthServiceError(
      401,
      "Refresh token không thuộc phiên đăng nhập hiện tại",
    );
  }
  await revokeRefreshToken({
    _id: payload.tokenId,
    userId: payload.id,
    tokenHash: hashToken(refreshToken),
    revokedAt: null,
  });
};

export { issueLoginTokens, refresh, logout };
