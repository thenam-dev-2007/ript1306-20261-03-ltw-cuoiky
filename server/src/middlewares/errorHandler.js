const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    let status = err.status || 500;
    let message = err.message || "Lỗi server nội bộ";

    if (err.name === "ValidationError") {
        status = 400;
        message = Object.values(err.errors).map((e) => e.message).join("; ");
    } else if (err.name === "CastError") {
        status = 400;
        message = "Giá trị không hợp lệ";
    } else if (err.code === 11000) {
        status = 409;
        message = "Dữ liệu đã tồn tại";
    }

    if (status >= 500) {
        console.error("Lỗi chi tiết:", err.stack);
        // Không lộ chi tiết lỗi nội bộ ra ngoài ở môi trường production
        if (process.env.NODE_ENV === "production") message = "Lỗi server nội bộ";
    }

    const body = { success: false, message };
    // giữ danh sách ghế bị trùng để FE hiển thị rõ ghế nào
    if (status === 409 && Array.isArray(err.conflictSeats)) body.conflictSeats = err.conflictSeats;
    if (status < 500 && Array.isArray(err.errors)) body.errors = err.errors;
    res.status(status).json(body);
};

export default errorHandler;