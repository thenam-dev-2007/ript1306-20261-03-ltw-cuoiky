import { NavLink, Outlet } from "react-router-dom";

const adminLinks = [
  { to: "/admin/stats", label: "Thống kê", icon: "" },
  { to: "/admin/movies", label: "Phim", icon: "" },
  { to: "/admin/rooms", label: "Phòng chiếu", icon: "" },
  { to: "/admin/showtimes", label: "Suất chiếu", icon: "" },
  { to: "/admin/combos", label: "Combo", icon: "" },
  { to: "/admin/vouchers", label: "Mã giảm giá", icon: "" },
  { to: "/admin/check-in", label: "Check-in vé", icon: "" },
];

const AdminLayout = () => (
  <div className="admin-layout">
    <aside className="admin-sidebar">
      <div className="admin-sidebar__heading">
        <span className="eyebrow">ANT Cinema</span>
        <h1>Quản trị</h1>
      </div>
      <nav className="admin-nav" aria-label="Điều hướng quản trị">
        {adminLinks.map(({ to, label, icon }) => (
          <NavLink
            className={({ isActive }) => `admin-nav__item${isActive ? " is-active" : ""}`}
            to={to}
            key={to}
          >
            <span aria-hidden="true">{icon}</span>{label}
          </NavLink>
        ))}
      </nav>
    </aside>
    <section className="admin-content"><Outlet /></section>
  </div>
);

export default AdminLayout;