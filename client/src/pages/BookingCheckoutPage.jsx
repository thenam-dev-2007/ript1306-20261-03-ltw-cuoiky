import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import ComboStep from "../components/booking/ComboStep";
import ConfirmStep from "../components/booking/ConfirmStep";
import OrderSummary from "../components/booking/OrderSummary";
import StepIndicator from "../components/booking/StepIndicator";
import useCountdownTo from "../hooks/useCountdown";
import useNotify from "../hooks/useNotify";
import { useAuth } from "../hooks/useAuth";
import { validateRecipient } from "../components/booking/recipient";
import {
  applyVoucher,
  cancelBooking,
  confirmBooking,
  fetchAvailableVouchers,
  fetchBooking,
  fetchBookingSeats,
  fetchCombos,
  fetchShowtime,
  removeVoucher,
  saveCombos,
} from "../services/bookingService";
import { clearSeats } from "../store/bookingSlice";
import { ArrowRight } from "lucide-react";

const STEP_NO = { combos: 2, confirm: 3 };
const MAX_COMBO_QTY = 20;
const FIELD_MAP = { customerName: "name", customerContact: "contact" };

const BookingCheckoutPage = () => {
    const { bookingId, step } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const notify = useNotify();

    const [booking, setBooking] = useState(null);
    const [seats, setSeats] = useState([]); // [{ seatId, seatNumber, price }]
    const [showtime, setShowtime] = useState(null);
    const [catalog, setCatalog] = useState([]);
    const [vouchers, setVouchers] = useState([]);
    const [qty, setQty] = useState({}); // { [comboId]: số lượng }
    const [deadline, setDeadline] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const { user } = useAuth();
    const [recipient, setRecipient] = useState(() => ({
        name: user?.name ?? user?.fullName ?? "",   // chỉnh theo field thật của user
        contact: user?.phone ?? user?.email ?? "",
    }));
    const [recipientErrors, setRecipientErrors] = useState({});

    const changeRecipient = (field, value) => {
        setRecipient((prev) => ({ ...prev, [field]: value }));
        setRecipientErrors((prev) => ({ ...prev, [field]: undefined }));
    };

  const inited = useRef(false);
  const doneRef = useRef(false);
  const movieIdRef = useRef(null);
  useEffect(() => {
    movieIdRef.current = showtime?.movieId?._id ?? showtime?.movieId ?? null;
  }, [showtime]);

  const leaveToMovie = useCallback(() => {
    dispatch(clearSeats());
    navigate(movieIdRef.current ? `/movies/${movieIdRef.current}` : "/", { replace: true });
  }, [dispatch, navigate]);

  const requestBookingData = useCallback(async () => {
    const [bookingResponse, seatsResponse, catalog] = await Promise.all([
      fetchBooking(bookingId),
      fetchBookingSeats(bookingId),
      fetchCombos(),
    ]);
    return { bookingResponse, seatsResponse, catalog };
  }, [bookingId]);

  const applyBookingData = useCallback(({ bookingResponse, seatsResponse, catalog }) => {
    const bk = bookingResponse.data;
    if (bk.status !== "PENDING") {
      doneRef.current = true;
      if (bk.status !== "CONFIRMED") notify.error("Đơn đặt vé đã hết hạn hoặc đã bị hủy");
      navigate(bk.status === "CONFIRMED" ? "/my-tickets" : "/", { replace: true });
      return;
    }

    setBooking(bk);
    setSeats(seatsResponse.seats.map((x) => ({
      seatId: String(x.seatId),
      seatNumber: x.seatNumber,
      price: x.price,
    })).sort((a, c) => a.seatNumber.localeCompare(c.seatNumber, undefined, { numeric: true })));
    setCatalog(catalog);
    setDeadline(new Date(bookingResponse.hold_expires_at).getTime());
    setError("");

    if (!inited.current) {
      inited.current = true;
      const sellable = new Set(catalog.map((combo) => String(combo._id)));
      const current = bk.combos || [];
      const kept = current.filter((combo) => sellable.has(String(combo.comboId)));
      if (kept.length < current.length) {
        notify.error("Một số combo đã ngừng bán và được gỡ khỏi đơn của bạn");
      }
      setQty(Object.fromEntries(kept.map((combo) => [String(combo.comboId), combo.quantity])));

      fetchShowtime(bk.showtimeId).then(setShowtime).catch(() => {});
      fetchAvailableVouchers().then(setVouchers).catch(() => {});
    }
  }, [navigate, notify]);

  const handleLoadError = useCallback((error) => {
    if (error.status === 404 || error.status === 400) {
      doneRef.current = true;
      notify.error("Đơn đặt vé không còn hiệu lực hoặc ghế đã hết hạn giữ");
      leaveToMovie();
    } else {
      setError(error.message);
    }
  }, [leaveToMovie, notify]);

  const load = useCallback(async () => {
    try {
      applyBookingData(await requestBookingData());
    } catch (error) {
      handleLoadError(error);
    }
  }, [applyBookingData, handleLoadError, requestBookingData]);

  useEffect(() => {
    let active = true;
    requestBookingData()
      .then((data) => { if (active) applyBookingData(data); })
      .catch((error) => { if (active) handleLoadError(error); });
    return () => { active = false; };
  }, [applyBookingData, handleLoadError, requestBookingData]);

  // Hết giờ: bỏ chọn ghế, nhả ghế phía server (best-effort) và về trang phim
  const onExpire = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    cancelBooking(bookingId).catch(() => {});
    notify.error("Hết thời gian giữ ghế, ghế đã được nhả");
    leaveToMovie();
  }, [bookingId, notify, leaveToMovie]);

  const left = useCountdownTo(deadline, onExpire);

  // Lỗi từ API: báo và đồng bộ lại; nếu đơn không còn hiệu lực thì load() sẽ đưa người dùng ra
  const fail = useCallback(
    async (e) => {
      notify.error(e.message);
      if (e.status === 404 || e.status === 409) await load();
    },
    [notify, load]
  );

  // Dữ liệu hiển thị: bước combo dùng số lượng đang chọn, bước xác nhận dùng số liệu server
  const view = useMemo(() => {
    if (!booking) return null;
    if (step === "confirm") {
      return {
        lines: (booking.combos || []).map((c) => ({
          key: String(c.comboId),
          name: c.name,
          quantity: c.quantity,
          amount: c.price * c.quantity,
        })),
        comboAmount: booking.comboAmount,
        discount: booking.discountAmount,
        voucherCode: booking.voucherCode,
        total: booking.totalAmount,
      };
    }
    const lines = catalog
      .filter((c) => qty[c._id] > 0)
      .map((c) => ({ key: c._id, name: c.name, quantity: qty[c._id], amount: c.price * qty[c._id] }));
    const comboAmount = lines.reduce((sum, l) => sum + l.amount, 0);
    // Voucher chỉ được server tính lại khi lưu combo, nên chỉ giữ giảm giá khi combo chưa đổi
    const unchanged = comboAmount === booking.comboAmount;
    const discount = unchanged ? booking.discountAmount : 0;
    return {
      lines,
      comboAmount,
      discount,
      voucherCode: unchanged ? booking.voucherCode : null,
      total: Math.max(0, booking.ticketAmount + comboAmount - discount),
    };
  }, [booking, step, catalog, qty]);

  const changeQty = (id, delta) => {
    const n = (qty[id] || 0) + delta;
    if (n < 0) return;
    if (n > MAX_COMBO_QTY) return notify.error(`Tối đa ${MAX_COMBO_QTY} phần cho mỗi loại combo`);
    setQty((prev) => {
      const next = { ...prev };
      if (n) next[id] = n;
      else delete next[id];
      return next;
    });
  };

  // Nhả ghế rồi chuyển trang (đổi ghế / hủy đơn)
  const releaseAndGo = async (path, message) => {
    setBusy(true);
    doneRef.current = true;
    try {
      await cancelBooking(bookingId);
    } catch (e) {
      if (e.status !== 404 && e.status !== 409) {
        doneRef.current = false;
        setBusy(false);
        notify.error(e.message);
        return;
      }
      // 404/409: đơn đã hết hạn hoặc đã hủy, cứ đi tiếp
    }
    dispatch(clearSeats());
    if (message) notify.success(message);
    navigate(path, { replace: true });
  };

  const changeSeats = () => releaseAndGo(`/showtimes/${booking.showtimeId}/seats`);
  const cancelOrder = () => {
    if (!window.confirm("Hủy đơn và nhả ghế đã giữ?")) return;
    releaseAndGo(movieIdRef.current ? `/movies/${movieIdRef.current}` : "/", "Đã hủy đơn đặt vé");
  };

  // Bước 2 → 3: lưu combo lên server (server tính lại tiền và gỡ voucher nếu không còn đủ điều kiện)
  const goConfirm = async () => {
    setBusy(true);
    try {
      const items = Object.entries(qty)
        .filter(([, n]) => n > 0)
        .map(([comboId, quantity]) => ({ comboId, quantity }));
      const res = await saveCombos(bookingId, items);
      if (booking.voucherCode && !res.data.voucherCode) notify.error(res.message);
      setBooking(res.data);
      navigate(`/booking/${bookingId}/confirm`);
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

  const applyCode = async (code) => {
    if (!code) {
      notify.error("Vui lòng nhập mã voucher!");
      return false;
    }
    setBusy(true);
    try {
      const res = await applyVoucher(bookingId, code);
      setBooking(res.data);
      notify.success(`Áp dụng thành công mã ${code}!`);
      return true;
    } catch (e) {
      await fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const removeCode = async () => {
    setBusy(true);
    try {
      const res = await removeVoucher(bookingId);
      setBooking(res.data);
      notify.success("Đã bỏ áp dụng voucher");
    } catch (e) {
      await fail(e);
    } finally {
      setBusy(false);
    }
  };

    const confirm = async () => {
        const errs = validateRecipient(recipient);
        if (Object.keys(errs).length) {
            setRecipientErrors(errs);
            notify.error("Vui lòng nhập đầy đủ thông tin nhận vé");
            document.getElementById(errs.name ? "rc-name" : "rc-contact")?.focus();
            return;
        }
        setBusy(true);
        try {
            await confirmBooking(bookingId, {
                customerName: recipient.name.trim(),
                customerContact: recipient.contact.trim(),
            });
            doneRef.current = true;
            dispatch(clearSeats());
            notify.success(`Đặt vé thành công! Đã tạo ${seats.length} mã QR vé`);
            navigate("/my-tickets", { replace: true });
        } 
        catch (e) {
          setBusy(false);
          if (e.status === 400 && e.errors?.length) {
              setRecipientErrors(
                  Object.fromEntries(e.errors.map(({ field, message }) => [FIELD_MAP[field] ?? field, message]))
              );
              notify.error(e.message);
              return;
          }
          await fail(e);
        }
    };

  // Mọi hook đã gọi xong ở trên, từ đây mới được return sớm
  if (!STEP_NO[step]) return <Navigate to={`/booking/${bookingId}/combos`} replace />;
  if (error) {
    return (
      <div className="page-container py-20 text-center">
        <p className="text-red-400">{error}</p>
        <button
          type="button"
          onClick={load}
          className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm transition hover:border-red-400"
        >
          Thử lại
        </button>
      </div>
    );
  }
  if (!booking || !view) {
    return <p className="page-container py-20 text-center text-neutral-400">Đang tải đơn đặt vé…</p>;
  }

  const subtotal = booking.ticketAmount + booking.comboAmount;

  return (
    <section className="page-container section-block">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur-xl">
        <div>
          <h1 className="text-xl font-extrabold">{showtime?.movieId?.title ?? "Đặt vé"}</h1>
          {showtime && (
            <p className="text-sm text-neutral-400">
              ANT Cinema · {showtime.roomId?.name} ·{" "}
              {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(
                new Date(showtime.startTime)
              )}
            </p>
          )}
        </div>
        <StepIndicator current={STEP_NO[step]} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
        {step === "combos" ? (
          <ComboStep
            combos={catalog}
            qty={qty}
            onChange={changeQty}
            onChangeSeats={changeSeats}
            busy={busy}
          />
        ) : (
            <ConfirmStep
                booking={booking}
                subtotal={subtotal}
                vouchers={vouchers}
                busy={busy}
                onApply={applyCode}
                onRemove={removeCode}
                onBack={() => navigate(`/booking/${bookingId}/combos`)}
                recipient={recipient}
                errors={recipientErrors}
                onRecipientChange={changeRecipient}
            />
        )}

        <OrderSummary
          seats={seats}
          ticketAmount={booking.ticketAmount}
          view={view}
          left={left}
          busy={busy}
          onCancel={cancelOrder}
          onAction={step === "combos" ? goConfirm : confirm}
          actionLabel={step === "combos" ? <>Tiếp tục Xác nhận &amp; Voucher <ArrowRight className="icon" size={16} /></> : `Xác nhận & Tạo ${seats.length} Vé QR`}
        />
      </div>
    </section>
  );
};

export default BookingCheckoutPage;