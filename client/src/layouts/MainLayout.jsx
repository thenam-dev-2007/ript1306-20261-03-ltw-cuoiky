import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { useToast } from "../hooks/useToast";
import Button from "../components/Button";
import logo from "../assets/logo.png";
import { Moon, Sun, UserRound } from "lucide-react";


const MainLayout = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";
  const isCustomer = user && !isAdmin;
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const handleLogout = async () => {
    try {
      await logout();
      showToast("Bạn đã đăng xuất");
    } catch (error) {
      showToast(error.message || "Không thể kết thúc phiên trên máy chủ", "error");
    }
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand" to={isAdmin ? "/admin" : "/"} onClick={closeMenu} aria-label="ANTCinema - trang chủ">
            <img className="brand__logo" src={logo} alt="ANTCinema" />
            <span className="brand__text">
              <span>ANT</span>
              <span className="brand__accent">Cinema</span>
            </span>
          </Link>
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <nav className={`main-nav${menuOpen ? " main-nav--open" : ""}`} aria-label="Điều hướng chính">
            {!isAdmin && (
              <>
                <NavLink to="/" end onClick={closeMenu}>Trang chủ</NavLink>
                <NavLink to="/schedule" onClick={closeMenu}>Lịch chiếu</NavLink>
                <NavLink to="/promotions" onClick={closeMenu}>Khuyến mãi</NavLink>
                <NavLink to="/ticket-prices" onClick={closeMenu}>Giá vé</NavLink>
              </>
            )}
            {isCustomer && <NavLink to="/my-tickets" onClick={closeMenu}>Vé của tôi</NavLink>}
            {isAdmin && <NavLink to="/admin" onClick={closeMenu}>Quản trị</NavLink>}
            <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label="Đổi giao diện">
              {theme === "dark" ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
              <span className="theme-toggle__label">{theme === "dark" ? "Sáng" : "Tối"}</span>
            </button>
            {!user && <NavLink className="nav-login" to="/login" onClick={closeMenu}>Đăng nhập</NavLink>}
            {user && (
              <div className="nav-user">
                <NavLink className="nav-user__name" to="/profile" onClick={closeMenu} title="Hồ sơ tài khoản">
                  <UserRound className="icon" size={16} />
                  <span>{user.name}</span>
                </NavLink>
                <Button variant="ghost" className="nav-user__logout" onClick={handleLogout}>Đăng xuất</Button>
              </div>
            )}
          </nav>
        </div>
      </header>
      <main className="site-main"><Outlet /></main>
      <footer className="site-footer">
        <div className="site-footer__inner">
          <Link className="brand brand--footer" to="/">
            <img className="brand__logo" src={logo} alt="ANTCinema" />
            <span className="brand__text">
              <span>ANT</span>
              <span className="brand__accent">Cinema</span>
            </span>
          </Link>
          <p>© 2026 ANTCinema : Rạp chiếu phim mini</p>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
