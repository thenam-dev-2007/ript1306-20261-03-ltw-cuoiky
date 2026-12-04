import { useCallback, useEffect, useRef, useState } from "react";
import QrScanner from "../components/QrScanner";
import { checkInService } from "../services/checkInService";
import { useToast } from "../hooks/useToast";

const CODE_REGEX = /^[A-F0-9]{24}$/;
const CODE_IN_TEXT = /(?<![A-F0-9])[A-F0-9]{24}(?![A-F0-9])/;
const SCAN_COOLDOWN_MS = 3000; // cùng một mã quét lại trong khoảng này thì bỏ qua

const STATUS_LABEL = { valid: "Hợp lệ", used: "Đã sử dụng", cancelled: "Đã hủy" };
const STATE_TITLE = {
  valid: "VÉ HỢP LỆ",
  used: "VÉ ĐÃ CHECK-IN",
  cancelled: "VÉ ĐÃ BỊ HỦY",
  showtime_cancelled: "SUẤT CHIẾU ĐÃ BỊ HỦY",
  ended: "SUẤT CHIẾU ĐÃ KẾT THÚC",
};
const METHOD_LABEL = { qr: "quét QR", code: "nhập mã" };

const formatTime = (value) => (value ? new Date(value).toLocaleString("vi-VN") : "—");

// QR chứa đúng ticketCode, nhưng vẫn lọc mã 24 ký tự phòng khi QR có thêm chữ khác
const extractCode = (raw) => String(raw ?? "").toUpperCase().match(CODE_IN_TEXT)?.[0] ?? null;

export default function AdminCheckInPage() {
  const { showToast, showError } = useToast();
  const inputRef = useRef(null);
  const busyRef = useRef(false);
  const lastScanRef = useRef({ key: "", at: 0 });

  const [mode, setMode] = useState("code"); // "code" | "qr"
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [result, setResult] = useState(null); // { valid, state, reason, ticket }
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [autoConfirm, setAutoConfirm] = useState(false);
  const autoRef = useRef(false);

  useEffect(() => {
    autoRef.current = autoConfirm;
  }, [autoConfirm]);

  // Mỗi lúc chỉ chạy một thao tác (chống quét/bấm trùng)
  const run = useCallback(async (task) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const confirmTicket = useCallback(
    async (ticketCode, method) => {
      try {
        await checkInService.confirm(ticketCode, method);
        showToast("Check-in thành công", "success");
      } catch (err) {
        showError(err, "Không check-in được vé");
      }
      // Làm mới kết quả để hiện trạng thái thật: đã check-in, hoặc lý do bị từ chối
      try {
        setResult(await checkInService.lookup(ticketCode));
      } catch {
        /* giữ nguyên kết quả cũ */
      }
    },
    [showToast, showError]
  );

  const processCode = useCallback(
    (ticketCode, method) =>
      run(async () => {
        setResult(null);
        setError(null);
        try {
          const res = await checkInService.lookup(ticketCode);
          setResult(res);
          if (res.valid && method === "qr" && autoRef.current) {
            await confirmTicket(ticketCode, "qr");
          }
        } catch (err) {
          setError(err.message || "Không kiểm tra được vé");
        }
      }),
    [run, confirmTicket]
  );

  const handleLookup = (event) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    setResult(null);
    setError(null);

    if (!normalized) return setFieldError("Vui lòng nhập mã vé");
    if (!CODE_REGEX.test(normalized)) return setFieldError("Mã vé gồm 24 ký tự chữ và số (0-9, A-F)");
    setFieldError("");
    processCode(normalized, "code");
  };

  const handleScan = useCallback(
    (text) => {
      if (busyRef.current) return;
      const ticketCode = extractCode(text);
      const key = ticketCode ?? String(text);
      const now = Date.now();
      if (lastScanRef.current.key === key && now - lastScanRef.current.at < SCAN_COOLDOWN_MS) return;
      lastScanRef.current = { key, at: now };

      if (!ticketCode) {
        setResult(null);
        setError("Mã QR này không phải vé của ANTCinema");
        return;
      }
      processCode(ticketCode, "qr");
    },
    [processCode]
  );

  const handleConfirm = () => {
    if (!result?.ticket) return;
    run(() => confirmTicket(result.ticket.ticketCode, mode === "qr" ? "qr" : "code"));
  };

  const reset = () => {
    setCode("");
    setFieldError("");
    setResult(null);
    setError(null);
  };

  const handleNext = () => {
    reset();
    if (mode === "code") inputRef.current?.focus();
  };

  const switchMode = (next) => {
    if (next === mode) return;
    reset();
    setMode(next);
  };

  const ticket = result?.ticket;
  const state = result?.state ?? (result?.valid ? "valid" : "invalid");
  const paused = busy || Boolean(result) || Boolean(error); // quét xong thì dừng nhận mã tới khi bấm «Quét vé tiếp theo»

  return (
    <section className="box">
      <h2>Check-in vé</h2>
      <p className="muted">Nhập mã vé hoặc quét mã QR trên vé của khách để kiểm tra, rồi xác nhận cho vào rạp.</p>

      <div className="tabs" role="tablist" aria-label="Hình thức check-in">
        <button type="button" role="tab" aria-selected={mode === "code"} className={mode === "code" ? "on" : ""} onClick={() => switchMode("code")}>
          Nhập mã
        </button>
        <button type="button" role="tab" aria-selected={mode === "qr"} className={mode === "qr" ? "on" : ""} onClick={() => switchMode("qr")}>
          Quét QR
        </button>
      </div>

      {mode === "code" ? (
        <form onSubmit={handleLookup} noValidate>
          <label className="lbl" htmlFor="ticketCode">Mã vé</label>
          <input
            id="ticketCode"
            ref={inputRef}
            className="field"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ví dụ: 3F9A1C0B7D2E4A56B8C1D0E2"
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? "ticketCode-error" : undefined}
          />
          {fieldError && <p id="ticketCode-error" className="alert" role="alert">{fieldError}</p>}
          <div className="actions">
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "Đang kiểm tra..." : "Kiểm tra"}
            </button>
          </div>
        </form>
      ) : (
        <div>
          <QrScanner onScan={handleScan} paused={paused} />
          <label className="switch-field" style={{ marginTop: 12 }}>
            <input type="checkbox" checked={autoConfirm} onChange={(e) => setAutoConfirm(e.target.checked)} />
            Tự động check-in khi quét QR hợp lệ
          </label>
          <p className="inline-hint">
            {paused ? "Bấm «Quét vé tiếp theo» để tiếp tục quét." : "Đưa mã QR của vé vào khung hình."}
          </p>
        </div>
      )}

      <div aria-live="polite">
        {error && <p className="alert" role="alert">{error}</p>}

        {ticket && (
          <div className="checkin-result" data-valid={result.valid} data-state={state}>
            <h3 className="checkin-result__title">{STATE_TITLE[state] ?? result.reason}</h3>
            {state === "used" && (
              <p className="checkin-result__note">
                Đã check-in lúc {formatTime(ticket.usedAt)}
                {ticket.checkedInBy ? ` bởi ${ticket.checkedInBy}` : ""}
                {ticket.checkInMethod ? ` (${METHOD_LABEL[ticket.checkInMethod] ?? ticket.checkInMethod})` : ""}
              </p>
            )}
            <dl className="checkin-result__list">
              <dt>Trạng thái</dt><dd>{STATUS_LABEL[ticket.status] ?? ticket.status}</dd>
              <dt>Phim</dt><dd>{ticket.movie ?? "—"}</dd>
              <dt>Phòng</dt><dd>{ticket.room ?? "—"}</dd>
              <dt>Suất chiếu</dt><dd>{formatTime(ticket.startTime)} – {formatTime(ticket.endTime)}</dd>
              <dt>Ghế</dt><dd>{ticket.seatLabel} ({ticket.seatType === "vip" ? "VIP" : "thường"})</dd>
              <dt>Mã vé</dt><dd>{ticket.ticketCode}</dd>
            </dl>
            <div className="actions">
              {result.valid && (
                <button className="btn" type="button" onClick={handleConfirm} disabled={busy}>
                  {busy ? "Đang xử lý..." : "Xác nhận cho vào"}
                </button>
              )}
              <button className="btn g" type="button" onClick={handleNext}>
                {mode === "qr" ? "Quét vé tiếp theo" : "Kiểm tra vé khác"}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="actions">
            <button className="btn g" type="button" onClick={handleNext}>
              {mode === "qr" ? "Quét vé tiếp theo" : "Thử lại"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}