import nodemailer from "nodemailer";

class EmailDeliveryError extends Error {
  constructor(message) {
    super(message);
    this.name = "EmailDeliveryError";
    this.status = 503;
  }
}

const sendOtpEmail = async ({ to, otp, purpose }) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_FROM) {
    throw new EmailDeliveryError("Dịch vụ email chưa được cấu hình SMTP");
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    ...(SMTP_USER && SMTP_PASS ? { auth: { user: SMTP_USER, pass: SMTP_PASS } } : {}),
  });
  try {
    await transporter.sendMail({
      from: SMTP_FROM,
      to,
      subject: purpose === "email-verification" ? "Xác thực tài khoản" : "Đặt lại mật khẩu",
      text: `Mã OTP của bạn là ${otp}. Mã có hiệu lực trong 6 phút.`,
    });
  } catch {
    throw new EmailDeliveryError("Không thể gửi email OTP, vui lòng thử lại sau");
  }
};

export { EmailDeliveryError, sendOtpEmail };
