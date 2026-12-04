import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { useToast } from "../hooks/useToast";
import { authService } from "../services/authService";
import { ArrowLeft } from "lucide-react";

const ForgotPasswordPage = () => {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ email: "", otp: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (step === 1) {
        const result = await authService.forgotPassword({ email: form.email.trim() });
        showToast(result.message || "Nếu email hợp lệ, mã OTP sẽ được gửi đến bạn");
        setStep(2);
      } else if (step === 2) {
        await authService.verifyResetOtp({ email: form.email.trim(), otp: form.otp });
        showToast("Mã OTP hợp lệ");
        setStep(3);
      } else {
        if (form.newPassword.length < 6) {
          setError("Mật khẩu mới cần ít nhất 6 ký tự");
          return;
        }
        if (form.newPassword !== form.confirmPassword) {
          setError("Mật khẩu xác nhận không khớp");
          return;
        }
        const result = await authService.resetPassword({
          email: form.email.trim(),
          newPassword: form.newPassword,
        });
        showToast(result.message || "Đổi mật khẩu thành công");
        navigate("/login", { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message || "Không thể xử lý yêu cầu");
    } finally {
      setLoading(false);
    }
  };

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">KHÔI PHỤC TÀI KHOẢN</span>
        <h1>Quên mật khẩu?</h1>
        <div className="step-indicator" aria-label={`Bước ${step} trên 3`}>
          {[1, 2, 3].map((number) => <span className={number <= step ? "is-current" : ""} key={number}>{number}</span>)}
        </div>
        <p className="auth-card__intro">
          {step === 1 ? "Nhập email để nhận mã xác thực." : step === 2 ? "Nhập OTP 6 chữ số trong email." : "Tạo mật khẩu mới cho tài khoản của bạn."}
        </p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={submit}>
          <FormInput id="email" label="Email" type="email" required value={form.email} onChange={update("email")} disabled={step > 1} />
          {step === 2 && <FormInput id="otp" label="Mã OTP" inputMode="numeric" maxLength={6} required value={form.otp} onChange={(event) => setForm((current) => ({ ...current, otp: event.target.value.replace(/\D/g, "").slice(0, 6) }))} />}
          {step === 3 && <>
            <FormInput id="newPassword" label="Mật khẩu mới" type="password" autoComplete="new-password" required value={form.newPassword} onChange={update("newPassword")} />
            <FormInput id="confirmPassword" label="Xác nhận mật khẩu mới" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={update("confirmPassword")} />
          </>}
          <Button type="submit" className="button--wide" loading={loading}>
            {step === 1 ? "Gửi mã OTP" : step === 2 ? "Xác thực OTP" : "Đổi mật khẩu"}
          </Button>
        </form>
        {step > 1 && <Button variant="link" className="back-link" onClick={() => { setError(""); setStep((current) => current - 1); }}><ArrowLeft className="icon" size={16} /> Quay lại bước trước</Button>}
        <p className="auth-card__foot"><Link to="/login">Quay lại đăng nhập</Link></p>
      </div>
    </section>
  );
};

export default ForgotPasswordPage;
