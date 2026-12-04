import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChartColumn, Film, KeyRound, LayoutDashboard, ScanLine, ShieldCheck, Ticket } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { profileService } from "../services/profileService";

const PHONE_PATTERN = /^(0|\+84)\d{9,10}$/;

const formatDate = (value) => (value ? new Intl.DateTimeFormat("vi-VN").format(new Date(value)) : "");

const LINKS = {
  admin: [
    { to: "/admin", icon: LayoutDashboard, title: "Trang quản trị", note: "Tổng quan hệ thống" },
    { to: "/admin/stats", icon: ChartColumn, title: "Thống kê", note: "Doanh thu và vé bán ra" },
    { to: "/admin/check-in", icon: ScanLine, title: "Check-in vé", note: "Quét QR, xác nhận cho vào" },
    { to: "/admin/movies", icon: Film, title: "Quản lý phim", note: "Thêm, sửa, ẩn phim" },
  ],
  member: [
    { to: "/my-tickets", icon: Ticket, title: "Vé của tôi", note: "Xem, lưu và hủy vé đã đặt" },
    { to: "/schedule", icon: CalendarDays, title: "Lịch chiếu", note: "Chọn suất và đặt vé mới" },
  ],
};

const Field = ({ id, label, error, children }) => (
  <div className="form-field">
    <label className="form-field__label" htmlFor={id}>{label}</label>
    {children}
    {error && <span className="form-field__error" role="alert">{error}</span>}
  </div>
);

const InfoForm = ({ user, onSaved }) => {
  const { showToast } = useToast();
  const [name, setName] = useState(user.name ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const dirty = name.trim() !== (user.name ?? "") || phone.trim() !== (user.phone ?? "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!name.trim()) next.name = "Vui lòng nhập họ tên";
    else if (name.trim().length > 100) next.name = "Họ tên tối đa 100 ký tự";
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) next.phone = "Số điện thoại không hợp lệ (VD: 0988123456)";
    setErrors(next);
    setMessage("");
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const data = await profileService.updateProfile({ name: name.trim(), phone: phone.trim() });
      onSaved(data.user);
      showToast("Đã cập nhật hồ sơ");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="profile-card" onSubmit={handleSubmit} noValidate>
      <h2>Thông tin cá nhân</h2>
      {message && <p className="inline-error" role="alert">{message}</p>}
      <div className="profile-fields">
        <Field id="pf-name" label="Họ và tên" error={errors.name}>
          <input id="pf-name" className="form-field__control" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </Field>
        <Field id="pf-email" label="Email">
          <input id="pf-email" className="form-field__control" value={user.email ?? ""} disabled />
        </Field>
        <Field id="pf-phone" label="Số điện thoại" error={errors.phone}>
          <input id="pf-phone" className="form-field__control" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="VD: 0988123456" />
        </Field>
      </div>
      <div className="profile-actions">
        <button className="button button--primary" type="submit" disabled={saving || !dirty}>
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
};

const PasswordForm = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const change = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    if (form.newPassword.length < 6 || form.newPassword.length > 128) next.newPassword = "Mật khẩu mới phải có từ 6 đến 128 ký tự";
    else if (form.newPassword === form.currentPassword) next.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại";
    if (form.confirm !== form.newPassword) next.confirm = "Mật khẩu nhập lại không khớp";
    setErrors(next);
    setMessage("");
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await profileService.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      showToast("Đổi mật khẩu thành công");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="profile-card" onSubmit={handleSubmit} noValidate>
      <h2><KeyRound className="icon" size={18} /> Đổi mật khẩu</h2>
      {message && <p className="inline-error" role="alert">{message}</p>}
      <div className="profile-fields">
        <Field id="pw-current" label="Mật khẩu hiện tại" error={errors.currentPassword}>
          <input id="pw-current" type="password" className="form-field__control" value={form.currentPassword} onChange={change("currentPassword")} autoComplete="current-password" />
        </Field>
        <Field id="pw-new" label="Mật khẩu mới" error={errors.newPassword}>
          <input id="pw-new" type="password" className="form-field__control" value={form.newPassword} onChange={change("newPassword")} autoComplete="new-password" />
        </Field>
        <Field id="pw-confirm" label="Nhập lại mật khẩu mới" error={errors.confirm}>
          <input id="pw-confirm" type="password" className="form-field__control" value={form.confirm} onChange={change("confirm")} autoComplete="new-password" />
        </Field>
      </div>
      <div className="profile-actions">
        <button className="button button--primary" type="submit" disabled={saving}>
          {saving ? "Đang đổi..." : "Đổi mật khẩu"}
        </button>
      </div>
    </form>
  );
};

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const isAdmin = user.role === "admin";
  const links = LINKS[isAdmin ? "admin" : "member"];
  const initial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();

  return (
    <section className="page-container profile-page">
      <div className="profile-hero">
        <div className="profile-avatar" aria-hidden="true">{initial}</div>
        <div className="profile-hero__text">
          <h1>{user.name}</h1>
          <p>{user.email}</p>
          <p className="profile-hero__meta">
            <span className={`profile-role${isAdmin ? " profile-role--admin" : ""}`}>
              {isAdmin && <ShieldCheck className="icon" size={14} />}
              {isAdmin ? "Quản trị viên" : "Thành viên"}
            </span>
            {user.createdAt && <span>Tham gia từ {formatDate(user.createdAt)}</span>}
          </p>
        </div>
      </div>

      <div className="profile-links">
        {links.map(({ to, icon: Icon, title, note }) => (
          <Link className="profile-link" to={to} key={to}>
            <Icon size={22} strokeWidth={1.75} />
            <strong>{title}</strong>
            <small>{note}</small>
          </Link>
        ))}
      </div>

      <div className="profile-grid">
        <InfoForm key={`${user.name}|${user.phone ?? ""}`} user={user} onSaved={updateUser} />
        <PasswordForm />
      </div>
    </section>
  );
};

export default ProfilePage;