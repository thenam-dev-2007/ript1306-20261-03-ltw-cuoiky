import { useState } from "react";
import { fm } from "./format";
import { ArrowLeft, Check } from "lucide-react";

const voucherLabel = (v) =>
  v.discountType === "percent"
    ? `Giảm ${v.discountValue}%${v.maxDiscountAmount ? ` (tối đa ${fm(v.maxDiscountAmount)})` : ""}`
    : `Giảm ${fm(v.discountValue)}`;

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 outline-none focus:border-red-400 aria-[invalid=true]:border-red-500";

const ConfirmStep = ({
  booking,
  subtotal,
  vouchers,
  busy,
  onApply,
  onRemove,
  onBack,
  recipient,
  errors,
  onRecipientChange,
}) => {
  const [code, setCode] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (await onApply(code.trim().toUpperCase())) setCode("");
  };

  return (
    <div className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
      {/* Tiêu đề */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Xác nhận đặt vé & Ưu đãi</h2>
          <p className="text-xs text-neutral-400">
            Kiểm tra thông tin vé và chọn mã giảm giá phù hợp
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm transition hover:border-red-400 disabled:opacity-40"
        >
          <ArrowLeft className="icon" size={16} /> Quay lại
        </button>
      </div>

      {/* Thông tin nhận vé */}
      <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <b>Thông tin nhận vé điện tử</b>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="rc-name" className="mb-1 block text-xs text-neutral-400">
              Họ và tên
            </label>
            <input
              id="rc-name"
              name="name"
              autoComplete="name"
              value={recipient.name}
              onChange={(e) => onRecipientChange("name", e.target.value)}
              placeholder="Nguyễn Văn A"
              aria-invalid={Boolean(errors.name)}
              className={inputCls}
            />
            <p className="mt-1 min-h-4 text-xs text-red-400">{errors.name}</p>
          </div>
          <div>
            <label htmlFor="rc-contact" className="mb-1 block text-xs text-neutral-400">
              Số điện thoại / Email
            </label>
            <input
              id="rc-contact"
              name="contact"
              autoComplete="email"
              value={recipient.contact}
              onChange={(e) => onRecipientChange("contact", e.target.value)}
              placeholder="0988 123 456"
              aria-invalid={Boolean(errors.contact)}
              className={inputCls}
            />
            <p className="mt-1 min-h-4 text-xs text-red-400">{errors.contact}</p>
          </div>
        </div>
      </div>

      {/* Voucher */}
      <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center justify-between">
          <b>
            ANT Cinema Voucher{" "}
            <small className="font-normal text-neutral-400">(1 mã / đơn)</small>
          </b>
          {booking.voucherCode && (
            <span className="rounded-full bg-green-500/15 px-3 py-0.5 text-xs font-bold text-green-400">
              Đang áp dụng: {booking.voucherCode}
            </span>
          )}
        </div>

        <form onSubmit={submit} className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Nhập mã voucher (VD: CINE20K)"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 uppercase outline-none focus:border-red-400"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl border border-white/10 bg-white/5 px-4 font-semibold transition hover:border-red-400 disabled:opacity-40"
          >
            Áp dụng
          </button>
        </form>

        {vouchers.length === 0 && (
          <small className="text-neutral-400">Hiện chưa có voucher khả dụng.</small>
        )}

        {vouchers.map((v) => {
          const ok = subtotal >= v.minOrderAmount;
          const on = booking.voucherCode === v.code;
          return (
            <div
              key={v.code}
              className={`flex items-center gap-3 rounded-2xl border bg-white/5 p-3 transition ${
                on ? "border-green-500" : "border-white/10"
              } ${ok ? "" : "opacity-55"}`}
            >
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-extrabold ${
                  ok
                    ? "bg-gradient-to-br from-amber-400 to-orange-600 text-black"
                    : "bg-white/10 text-neutral-400"
                }`}
              >
                %
              </span>
              <div className="min-w-0 flex-1">
                <b>{voucherLabel(v)}</b>{" "}
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold">
                  {v.code}
                </span>
                <div className="text-xs text-neutral-400">
                  {v.description || `Áp dụng cho đơn từ ${fm(v.minOrderAmount)} trở lên`}
                  {" · HSD "}
                  {new Date(v.endDate).toLocaleDateString("vi-VN")}
                </div>
                {ok ? (
                  <small className="text-green-400"><Check className="icon" size={14} /> Đủ điều kiện áp dụng</small>
                ) : (
                  <small className="text-red-400">
                    Mua thêm {fm(v.minOrderAmount - subtotal)} để sử dụng
                  </small>
                )}
              </div>
              <button
                type="button"
                disabled={busy || (!ok && !on)}
                onClick={() => (on ? onRemove() : onApply(v.code))}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  on
                    ? "bg-gradient-to-b from-red-500 to-red-700 text-white"
                    : "border border-white/10 bg-white/5 hover:border-red-400"
                }`}
              >
                {on ? "Đang dùng" : "Áp dụng"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ConfirmStep;