import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/Button";
import FormInput from "../components/FormInput";
import { useAuth } from "../hooks/useAuth";

const LoginPage = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  
  if (user) return <Navigate to={user.role === "admin" ? "/admin" : "/"} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await login(form);
      const destination = result.user.role === "admin"
      ? "/admin"
      : location.state?.from?.pathname || "/";
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Đăng nhập không thành công");
      if (requestError.status === 403) {
        sessionStorage.setItem("redcine-pending-email", form.email);
        navigate("/verify-email", { state: { email: form.email } });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">CHÀO MỪNG TRỞ LẠI</span>
        <h1>Đăng nhập</h1>
        <p className="auth-card__intro">Đăng nhập để quản lý vé và tiếp tục hành trình điện ảnh.</p>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={handleSubmit}>
          <FormInput id="email" label="Email" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <FormInput id="password" label="Mật khẩu" type="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <div className="auth-card__links auth-card__links--right"><Link to="/forgot-password">Quên mật khẩu?</Link></div>
          <Button type="submit" className="button--wide" loading={loading}>Đăng nhập</Button>
        </form>
        <p className="auth-card__foot">Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></p>
      </div>
    </section>
  );
};

export default LoginPage;
