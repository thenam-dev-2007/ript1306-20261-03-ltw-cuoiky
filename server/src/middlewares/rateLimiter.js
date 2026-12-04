import rateLimit, { ipKeyGenerator } from "express-rate-limit";

const ipKey = (req) => `ip:${ipKeyGenerator(req.ip)}`;

// Theo user nếu đã xác thực, không có thì mới dùng IP làm dự phòng
const userKey = (req) => (req.user?._id ? `user:${req.user._id}` : ipKey(req));

const createLimiter = ({ windowMs, limit, message, keyGenerator = ipKey, ...rest }) =>
    rateLimit({
        windowMs,
        limit,
        keyGenerator,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message },
        ...rest,
    });

// Theo IP: chạy trước xác thực
const globalLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    message: "Bạn gửi quá nhiều request. Vui lòng thử lại sau.",
});

// Theo IP: chưa có user lúc đăng nhập/đăng ký
const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: "Quá nhiều lần thử. Vui lòng thử lại sau.",
});

// Đăng nhập: chỉ đếm lần thất bại
const loginLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: "Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau.",
});

const registerLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    message: "Quá nhiều lần đăng ký. Vui lòng thử lại sau.",
});

// verify-email, resend-otp, forgot-password, verify-reset-otp, reset-password
const otpLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau.",
});

// refresh + logout: client gọi thường xuyên nên để rộng
const refreshLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    message: "Bạn thao tác quá nhanh. Vui lòng thử lại sau.",
});

// Đổi mật khẩu: theo user
const passwordLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: userKey,
    message: "Quá nhiều lần đổi mật khẩu. Vui lòng thử lại sau.",
});

// Theo USER: mọi thao tác booking
const bookingLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 150,
    keyGenerator: userKey,
    message: "Bạn thao tác quá nhanh, vui lòng thử lại sau.",
});

// Theo USER: giữ ghế
const seatHoldLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: userKey,
    message: "Bạn chọn ghế quá nhanh, vui lòng thử lại sau.",
});

// Theo user nếu có token, không thì theo IP: sơ đồ ghế
const seatMapLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: userKey,
    message: "Bạn tải sơ đồ ghế quá nhiều lần.",
});

export {
    globalLimiter, authLimiter, loginLimiter, registerLimiter, otpLimiter,
    refreshLimiter, passwordLimiter, bookingLimiter, seatHoldLimiter, seatMapLimiter,
};