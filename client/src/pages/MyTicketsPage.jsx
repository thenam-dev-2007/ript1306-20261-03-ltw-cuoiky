import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Spinner from "../components/Spinner";
import { useToast } from "../hooks/useToast";
import { ticketService } from "../services/ticketService";

const formatDate = (value) => {
  if (!value) return "Chưa có thông tin suất chiếu";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
};

const formatMoney = (value) => new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
}).format(value || 0);

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const fitText = (ctx, text, maxWidth) => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
};

const MyTicketsPage = () => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [now, setNow] = useState(null);
  const { showToast } = useToast();

  const requestTickets = useCallback(
    () => ticketService.getMyTickets({ limit: 100 }),
    [],
  );

  const fetchTickets = useCallback(async () => {
    try {
      setResult(await requestTickets());
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Không thể tải vé của bạn");
    } finally {
      setLoading(false);
    }
  }, [requestTickets]);

  useEffect(() => {
    let active = true;
    requestTickets()
      .then((tickets) => {
        if (active) {
          setResult(tickets);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Không thể tải vé của bạn");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestTickets]);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    const frame = window.requestAnimationFrame(updateTime);
    const timer = window.setInterval(updateTime, 1000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, []);

  const loadTickets = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    await fetchTickets();
  }, [fetchTickets]);

  const bookings = useMemo(() => {
    const groups = new Map();
    for (const ticket of result?.tickets || []) {
      const booking = ticket.bookingId || {};
      const bookingId = booking._id || ticket.bookingId || ticket._id;
      if (!groups.has(bookingId)) {
        groups.set(bookingId, {
          id: booking._id || bookingId,
          code: booking.bookingCode || String(bookingId).slice(-8).toUpperCase(),
          status: booking.status || "confirmed",
          totalPrice: booking.totalPrice,
          discountAmount: booking.discountAmount,
          voucherCode: booking.voucherCode,
          combos: booking.combos || [],
          showtime: ticket.showtimeId || {},
          tickets: [],
          customerName: booking.customerName,
          customerContact: booking.customerContact,
        });
      }
      groups.get(bookingId).tickets.push(ticket);
    }
    return [...groups.values()];
  }, [result]);
  const cancellationCutoffHours = result?.cancellationCutoffHours ?? 2;

  const canCancelTicket = (ticket, showtime) =>
    ticket.status === "valid"
    && Boolean(showtime.startTime)
    && now !== null
    && now < new Date(showtime.startTime).getTime()
      - cancellationCutoffHours * 60 * 60 * 1000;

  const requestCancel = (ticket, bookingCode) =>
    setCancelTarget({ id: ticket._id, seatLabel: ticket.seatLabel, bookingCode });

  const closeCancel = () => {
    if (!cancelLoading) setCancelTarget(null);
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await ticketService.cancelTicket(cancelTarget.id);
      showToast(`Đã hủy vé ghế ${cancelTarget.seatLabel}`);
      setCancelTarget(null);
      await loadTickets();
    } catch (requestError) {
      showToast(requestError.message || "Không thể hủy vé", "error");
    } finally {
      setCancelLoading(false);
    }
  };

    // Lưu vé thành ảnh PNG (vẽ bằng canvas, QR lấy từ chính mã trên trang)
  const saveTicket = async ({ ticket, movie, room, showtime, bookingCode }) => {
    try {
      const svg = document.querySelector(`#qr-${ticket._id} svg`);
      if (!svg) throw new Error("Không tìm thấy mã QR của vé");
      await document.fonts?.ready;
      const qrImage = await loadImage(
        `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
      );

      const W = 900;
      const H = 340;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      const font = '"Be Vietnam Pro", system-ui, sans-serif';
      const textMax = W - 340;

      ctx.fillStyle = "#17141a";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#e5212e";
      ctx.fillRect(0, 0, 12, H);

      ctx.fillStyle = "#ff4b5f";
      ctx.font = `800 18px ${font}`;
      ctx.fillText("ANT CINEMA", 44, 50);

      ctx.fillStyle = "#ffffff";
      ctx.font = `800 30px ${font}`;
      ctx.fillText(fitText(ctx, movie.title || "Suất chiếu", textMax), 44, 98);

      ctx.fillStyle = "#b9b5bf";
      ctx.font = `500 20px ${font}`;
      ctx.fillText(fitText(ctx, formatDate(showtime.startTime), textMax), 44, 138);
      ctx.fillText(`Phòng ${room.name || "—"} · ${ticket.seatType === "vip" ? "Ghế VIP" : "Ghế thường"}`, 44, 168);

      ctx.fillStyle = "#ff4b5f";
      ctx.font = `800 52px ${font}`;
      ctx.fillText(`GHẾ ${ticket.seatLabel}`, 44, 238);

      ctx.fillStyle = "#b9b5bf";
      ctx.font = `500 15px ${font}`;
      ctx.fillText(`Mã vé: ${ticket.ticketCode}`, 44, 282);
      ctx.fillText(`Mã đơn: ${bookingCode}`, 44, 304);
      ctx.fillText("Đưa mã QR cho nhân viên khi vào rạp", 44, 326);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(W - 290, 40, 260, 260);
      ctx.drawImage(qrImage, W - 280, 50, 240, 240);

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `ve-${ticket.seatLabel}-${ticket.ticketCode}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast(`Đã lưu vé ghế ${ticket.seatLabel}`);
    } catch (saveError) {
      showToast(saveError.message || "Không thể lưu vé", "error");
    }
  };

  return (
    <section className="page-container section-block tickets-page">
      <div className="section-heading">
        <div><span className="eyebrow">HÀNH TRÌNH CỦA BẠN</span><h1>Vé của tôi</h1></div>
        <Button variant="outline" onClick={loadTickets}>Làm mới</Button>
      </div>
      <p className="page-intro">Mỗi ghế là một vé riêng. Mã QR trên vé được tạo từ ticketCode của bạn.</p>
      {loading && <Spinner label="Đang tải vé..." />}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {!loading && !error && !bookings.length && (
        <EmptyState title="Bạn chưa có vé nào" description="Vé sau khi đặt thành công sẽ xuất hiện tại đây." />
      )}
      {!loading && !error && (
        <div className="booking-list">
          {bookings.map((booking) => {
            const showtime = booking.showtime || {};
            const movie = showtime.movieId || {};
            const room = showtime.roomId || {};
            const allCancelled = booking.tickets.length > 0
              && booking.tickets.every((item) => item.status === "cancelled");
            const bookingStatus = allCancelled ? "cancelled" : booking.status;

            return (
              <article className="booking-card" key={booking.id}>
                <header className="booking-card__header">
                  <div>
                    <span className="eyebrow">MÃ ĐƠN</span>
                    <h2>{booking.code}</h2>
                  </div>
                  <span className={`status-pill status-pill--${bookingStatus}`}>
                    {bookingStatus === "confirmed" ? "Đã xác nhận" : "Đã hủy"}
                  </span>
                </header>
                <div className="booking-card__summary">
                  <div className="booking-card__poster">
                    {movie.posterUrl
                      ? <img src={movie.posterUrl} alt={`Poster ${movie.title || "phim"}`} />
                      : <span aria-hidden="true">R</span>}
                  </div>
                  <div className="booking-card__details">
                    <h3>{movie.title || "Suất chiếu ANT Cinema"}</h3>
                    <p>{formatDate(showtime.startTime)}</p>
                    <p>Phòng {room.name || "—"} · {booking.tickets.length} vé</p>
                    {booking.customerName && <p>Người nhận: {booking.customerName} · {booking.customerContact}</p>}
                    {booking.combos.length > 0 && <p>Combo: {booking.combos.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>}
                    {booking.voucherCode && <p>Mã giảm giá: {booking.voucherCode} · Giảm {formatMoney(booking.discountAmount)}</p>}
                    <strong>{formatMoney(booking.totalPrice)}</strong>
                  </div>
                </div>
                <div className="ticket-grid">
                {booking.tickets.map((ticket) => {
                  const cancellable = canCancelTicket(ticket, showtime);
                  return (
                    <div
                      className={`ticket-card ticket-row${ticket.status === "cancelled" ? " ticket-card--cancelled" : ""}`}
                      key={ticket._id}
                    >
                      <div className="ticket-row__seat">
                        <span className="eyebrow">GHẾ</span>
                        <strong>{ticket.seatLabel}</strong>
                      </div>

                      <div className="ticket-card__info ticket-row__info">
                        <p className="ticket-card__code">Mã vé: <strong>{ticket.ticketCode}</strong></p>
                        <p>{ticket.seatType === "vip" ? "Ghế VIP" : "Ghế thường"} · Phòng {room.name || "—"}</p>
                        {ticket.status === "valid" && !cancellable && (
                          <small className="ticket-card__hint">
                            Chỉ hủy được trước giờ chiếu {cancellationCutoffHours} tiếng
                          </small>
                        )}
                      </div>

                      <span className={`status-pill status-pill--${ticket.status} ticket-row__status`}>
                        {ticket.status === "valid" ? "Còn hiệu lực" : ticket.status === "used" ? "Đã sử dụng" : "Đã hủy"}
                      </span>

                      <div className="ticket-row__actions">
                        {ticket.status === "valid" && (
                          <>
                            <Button
                              variant="outline"
                              className="button--small"
                              onClick={() => saveTicket({ ticket, movie, room, showtime, bookingCode: booking.code })}
                            >
                              Lưu vé
                            </Button>
                            <Button
                              variant="outline"
                              className="button--small"
                              disabled={!cancellable}
                              title={cancellable ? "Hủy vé ghế này" : `Chỉ hủy được trước giờ chiếu ${cancellationCutoffHours} tiếng`}
                              onClick={() => requestCancel(ticket, booking.code)}
                            >
                              Hủy vé
                            </Button>
                          </>
                        )}
                      </div>

                      {ticket.ticketCode && (
                        <div className="ticket-card__qr ticket-row__qr" id={`qr-${ticket._id}`} aria-label={`Mã QR vé ${ticket.ticketCode}`}>
                          <QRCodeSVG value={ticket.ticketCode} size={64} level="M" includeMargin />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              </article>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Xác nhận hủy vé"
        confirmLabel="Hủy vé"
        loading={cancelLoading}
        onCancel={closeCancel}
        onConfirm={confirmCancel}
      >
        <p>
          Bạn chắc chắn muốn hủy vé ghế <strong>{cancelTarget?.seatLabel}</strong>
          {" "}(đơn <strong>{cancelTarget?.bookingCode}</strong>)? Hành động không thể hoàn tác.
        </p>
      </ConfirmDialog>
    </section>
  );
};

export default MyTicketsPage;
