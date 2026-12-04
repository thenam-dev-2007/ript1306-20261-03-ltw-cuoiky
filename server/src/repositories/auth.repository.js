import mongoose from "mongoose";
import RefreshToken from "../models/refreshToken.model.js";
import User from "../models/user.model.js";

const userExistsByEmail = (email) => User.exists({ email });

const createUser = (data) => User.create(data);

const findUserByEmail = (email, { select, session } = {}) => {
  let query = User.findOne({ email });
  if (select) query = query.select(select);
  if (session) query = query.session(session);
  return query;
};

const findUserById = (id, { select, session } = {}) => {
  let query = User.findById(id);
  if (select) query = query.select(select);
  if (session) query = query.session(session);
  return query;
};

const saveUser = (user, options) => user.save(options);

const createRefreshToken = async (data, session) => {
  if (!session) return RefreshToken.create(data);
  const [token] = await RefreshToken.create([data], { session });
  return token;
};

const findRefreshToken = (filter, { includeTokenHash = false, session } = {}) => {
  let query = RefreshToken.findOne(filter);
  if (includeTokenHash) query = query.select("+tokenHash");
  if (session) query = query.session(session);
  return query;
};

const findActiveRefreshSession = (filter) => RefreshToken.findOne(filter);

const revokeRefreshToken = (filter, session) => RefreshToken.findOneAndUpdate(
  filter,
  { $set: { revokedAt: new Date() } },
  { new: true, ...(session ? { session } : {}) },
);

const revokeRefreshTokens = (filter, session) => RefreshToken.updateMany(
  filter,
  { $set: { revokedAt: new Date() } },
  session ? { session } : {},
);

const withTransaction = async (operation) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } finally {
    await session.endSession();
  }
};

export {
  userExistsByEmail,
  createUser,
  findUserByEmail,
  findUserById,
  saveUser,
  createRefreshToken,
  findRefreshToken,
  findActiveRefreshSession,
  revokeRefreshToken,
  revokeRefreshTokens,
  withTransaction,
};
