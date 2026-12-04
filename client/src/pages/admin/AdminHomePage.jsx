import { Link } from "react-router-dom";
import {
  BarChart3,
  Film,
  Armchair,
  CalendarClock,
  Popcorn,
  Percent,
  ScanLine,
} from "lucide-react";

// Sửa đường dẫn `to` cho khớp với menu bên trái (xem App.jsx) nếu khác.
const SHORTCUTS = [
  { to: "/admin/stats", icon: BarChart3, title: "Thống kê", text: "Doanh thu, vé bán và phim nổi bật" },
  { to: "/admin/movies", icon: Film, title: "Quản lý phim", text: "Danh sách, thêm và chỉnh sửa phim" },
  { to: "/admin/rooms", icon: Armchair, title: "Phòng chiếu", text: "Sơ đồ ghế và trạng thái phòng" },
  { to: "/admin/showtimes", icon: CalendarClock, title: "Suất chiếu", text: "Lên lịch chiếu, giá vé và phòng" },
  { to: "/admin/combos", icon: Popcorn, title: "Combo", text: "Bắp nước, ảnh và giá combo" },
  { to: "/admin/vouchers", icon: Percent, title: "Mã giảm giá", text: "Quản lý chương trình ưu đãi" },
  { to: "/admin/check-in", icon: ScanLine, title: "Check-in vé", text: "Quét mã QR hoặc nhập mã vé" },
];

export default function AdminHomePage() {
  return (
    <section className="admin-dashboard">
      <p className="eyebrow">ANT Control</p>
      <h1>Xin chào, quản trị viên</h1>

      <div className="admin-shortcuts">
        {SHORTCUTS.map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to}>
            <span className="admin-shortcuts__icon">
              <Icon className="icon" size={22} />
            </span>
            <strong>{title}</strong>
            <small>{text}</small>
          </Link>
        ))}
      </div>
    </section>
  );
}