import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./hooks/useAuth";

const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const MyTicketsPage = lazy(() => import("./pages/MyTicketsPage"));
const MovieDetailPage = lazy(() => import("./pages/MovieDetailPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const AdminHomePage = lazy(() => import("./pages/admin/AdminHomePage"));
const MovieFormPage = lazy(() => import("./pages/admin/MovieFormPage"));
const MovieListPage = lazy(() => import("./pages/admin/MovieListPage"));
const RoomFormPage = lazy(() => import("./pages/admin/RoomFormPage"));
const RoomListPage = lazy(() => import("./pages/admin/RoomListPage"));
const VoucherFormPage = lazy(() => import("./pages/admin/VoucherFormPage"));
const VoucherListPage = lazy(() => import("./pages/admin/VoucherListPage"));
const AdminShowtimesPage = lazy(() => import("./pages/AdminShowtimesPage"));
const SeatSelectionPage = lazy(() => import("./pages/SeatSelectionPage"));
const BookingCheckoutPage = lazy(() => import("./pages/BookingCheckoutPage"));
const AdminStatsPage = lazy(() => import("./pages/AdminStatsPage"));
const AdminCombosPage = lazy(() => import("./pages/AdminCombosPage"));
const AdminCheckInPage = lazy(() => import("./pages/AdminCheckInPage"));
const SchedulePage = lazy(() => import("./pages/SchedulePage"));
const PromotionsPage = lazy(() => import("./pages/PromotionsPage"));
const TicketPricePage = lazy(() => import("./pages/TicketPricePage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

const NotFoundPage = () => (
  <section className="not-found page-container">
    <span className="eyebrow">404 KHÔNG TÌM THẤY</span>
    <h1>Trang này đã rời rạp</h1>
    <p>Đường dẫn bạn truy cập không tồn tại / đã được thay đổi</p>
    <Link className="button button--primary" to="/">Về trang chủ</Link>
  </section>
);

const BlockAdmin = ({ children }) => {
  const { user } = useAuth();
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  return children;
};

const App = () => (
  <Suspense fallback={<div role="status">Đang tải trang...</div>}>
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="movies/:id" element={<BlockAdmin><MovieDetailPage /></BlockAdmin>} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/promotions" element={<PromotionsPage />} />
        <Route path="/ticket-prices" element={<TicketPricePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="my-tickets" element={<ProtectedRoute customerOnly><MyTicketsPage /></ProtectedRoute>} />
        <Route path="profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route
          path="showtimes/:showtimeId/seats"
          element={<ProtectedRoute customerOnly><SeatSelectionPage /></ProtectedRoute>}
        />
        <Route
          path="booking/:bookingId/:step"
          element={<ProtectedRoute customerOnly><BookingCheckoutPage /></ProtectedRoute>}
        />
        <Route
          path="admin"
          element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}
        >
          <Route index element={<AdminHomePage />} />
          <Route path="movies" element={<MovieListPage />} />
          <Route path="movies/new" element={<MovieFormPage />} />
          <Route path="movies/:id/edit" element={<MovieFormPage />} />
          <Route path="rooms" element={<RoomListPage />} />
          <Route path="rooms/new" element={<RoomFormPage />} />
          <Route path="rooms/:id/edit" element={<RoomFormPage />} />
          <Route path="combos" element={<AdminCombosPage />} />
          <Route path="check-in" element={<AdminCheckInPage />} />
          <Route path="showtimes" element={<AdminShowtimesPage />} />
          <Route path="stats" element={<AdminStatsPage />} />
          <Route path="vouchers" element={<VoucherListPage />} />
          <Route path="vouchers/new" element={<VoucherFormPage />} />
          <Route path="vouchers/:id/edit" element={<VoucherFormPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  </Suspense>
);

export default App;
