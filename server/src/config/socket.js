import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { findActiveRefreshSession, findUserById } from "../repositories/auth.repository.js";

let io = null;
const MAX_ROOMS_PER_SOCKET = 3;

// Chỉ cho kết nối khi access token còn hạn và phiên đăng nhập chưa bị thu hồi
const authenticateSocket = async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        const secret = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET;
        if (typeof token !== "string" || !secret) return next(new Error("unauthorized"));

        const decoded = jwt.verify(token, secret);
        if (!decoded?.id || !mongoose.isValidObjectId(decoded.tokenId) || decoded.tokenType === "refresh") {
            return next(new Error("unauthorized"));
        }

        const session = await findActiveRefreshSession({
            _id: decoded.tokenId,
            userId: decoded.id,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        });
        if (!session) return next(new Error("unauthorized"));

        const user = await findUserById(decoded.id, { select: "_id role isActive" });
        if (!user || !user.isActive) return next(new Error("unauthorized"));

        socket.data.user = { id: String(user._id), role: user.role };
        return next();
    } catch {
        return next(new Error("unauthorized")); // token sai hoặc hết hạn
    }
};

export const initSocket = (httpServer, allowedOrigins) => {
    io = new Server(httpServer, { cors: { origin: allowedOrigins } });
    io.use(authenticateSocket);

    io.on("connection", (socket) => {
        socket.on("showtime:join", (id) => {
            if (typeof id !== "string" || !mongoose.isObjectIdOrHexString(id)) return;
            if (socket.rooms.size - 1 >= MAX_ROOMS_PER_SOCKET) return; // rooms gồm cả phòng riêng của socket
            socket.join(`showtime:${id}`);
        });
        socket.on("showtime:leave", (id) => {
            if (typeof id === "string") socket.leave(`showtime:${id}`);
        });
    });
    return io;
};

export const closeSocket = () => {
    if (!io) return;
    io.disconnectSockets(true);
    io.engine.close();
    io = null;
};

export const emitSeats = (showtimeId, seatIds, status) => {
    io?.to(`showtime:${showtimeId}`).emit("seats:updated", {
        showtimeId: String(showtimeId),
        seatIds: seatIds.map(String),
        status, // LOCKED | BOOKED | AVAILABLE
    });
};

// refs: [{ showtimeId, seatId }], gom theo suất chiếu rồi emit
export const emitSeatRefs = (refs, status) => {
    const groups = new Map();
    for (const { showtimeId, seatId } of refs) {
        const key = String(showtimeId);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(seatId);
    }
    for (const [showtimeId, seatIds] of groups) emitSeats(showtimeId, seatIds, status);
};

export const emitShowtimeCancelled = (showtimeId) => {
    io?.to(`showtime:${showtimeId}`).emit("showtime:cancelled", { showtimeId: String(showtimeId) });
};