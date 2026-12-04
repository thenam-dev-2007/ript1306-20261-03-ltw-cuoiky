import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { useToast } from "../hooks/useToast";
import { authService } from "../services/authService";
import { ArrowLeft, Mail } from "lucide-react";

const VerifyEmailPage = () => {
  const location = useLocation();
  const { showToast } = useToast();
  const [email, setEmail] = useState(location.state?.email || sessionStorage.getItem("redcine-pending-email") || "");
  const [otp, setOtp] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await authService.verifyEmail({ email: email.trim(), otp });
      sessionStorage.removeItem("redcine-pending-email");
      showToast(result.message || "Xác thực email thành công");
      window.location.assign("/login");
    } catch (requestError) {
      setError(requestError.message || "Mã xác thực không hợp lệ");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await authService.resendOtp({ email: email.trim() });
      showToast(result.message || "Đã gửi lại mã xác thực");
      setSeconds(60);
    } catch (requestError) {
      setError(requestError.message || "Không thể gửi lại mã");
      if (requestError.status === 429) setSeconds(60);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="auth-card__symbol" aria-hidden="true"><Mail size={26} strokeWidth={1.75} /></span>
        <span className="eyebrow">XÁC THỰC TÀI KHOẢN</span>
        <h1>Kiểm tra email</h1>
        <p className="auth-card__intro">Nhập mã OTP 6 chữ số đã gửi đến email của bạn.</p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={handleVerify}>
          <FormInput id="email" label="Email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <FormInput id="otp" label="Mã OTP" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} />
          <Button type="submit" className="button--wide" loading={loading}>Xác thực email</Button>
        </form>
        <div className="auth-card__foot auth-card__foot--row">
          <span>Chưa nhận được mã?</span>
          <Button variant="link" onClick={handleResend} disabled={loading || seconds > 0 || !email}>
            {seconds > 0 ? `Gửi lại sau ${seconds}s` : "Gửi lại OTP"}
          </Button>
        </div>
        <Link className="back-link" to="/login"><ArrowLeft className="icon" size={16} /> Quay lại đăng nhập</Link>
      </div>
    </section>
  );
};

export default VerifyEmailPage;
