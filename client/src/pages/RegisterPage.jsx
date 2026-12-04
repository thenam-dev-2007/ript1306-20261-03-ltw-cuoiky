import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RegisterPage = () => {
  const { user, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState("");
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to={user.role === "admin" ? "/admin" : "/"} replace />;

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Vui lòng nhập họ tên";
    if (!emailPattern.test(form.email.trim())) nextErrors.email = "Email không đúng định dạng";
    if (form.password.length < 6) nextErrors.password = "Mật khẩu cần ít nhất 6 ký tự";
    if (form.confirmPassword !== form.password) nextErrors.confirmPassword = "Mật khẩu xác nhận không khớp";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setRequestError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const result = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      sessionStorage.setItem("redcine-pending-email", form.email.trim());
      showToast(result.message || "Tạo tài khoản thành công");
      navigate(result.verificationRequired ? "/verify-email" : "/login", {
        replace: true,
        state: { email: form.email.trim() },
      });
    } catch (error) {
      setRequestError(error.message || "Không thể tạo tài khoản");
    } finally {
      setLoading(false);
    }
  };

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">THAM GIA ANT Cinema</span>
        <h1>Tạo tài khoản</h1>
        <p className="auth-card__intro">Một tài khoản để lưu giữ mọi khoảnh khắc điện ảnh.</p>
        {requestError && <div className="inline-error" role="alert">{requestError}</div>}
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <FormInput id="name" label="Họ và tên" autoComplete="name" required value={form.name} error={errors.name} onChange={update("name")} />
          <FormInput id="email" label="Email" type="email" autoComplete="email" required value={form.email} error={errors.email} onChange={update("email")} />
          <FormInput id="password" label="Mật khẩu" type="password" autoComplete="new-password" required value={form.password} error={errors.password} onChange={update("password")} />
          <FormInput id="confirmPassword" label="Xác nhận mật khẩu" type="password" autoComplete="new-password" required value={form.confirmPassword} error={errors.confirmPassword} onChange={update("confirmPassword")} />
          <Button type="submit" className="button--wide" loading={loading}>Tạo tài khoản</Button>
        </form>
        <p className="auth-card__foot">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
      </div>
    </section>
  );
};

export default RegisterPage;
