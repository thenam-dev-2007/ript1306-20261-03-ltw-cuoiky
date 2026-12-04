import { fm } from "./format";

const OrderSummary = ({
    seats,
    ticketAmount,
    view,
    left,
    actionLabel,
    onAction,
    busy,
    onCancel,
}) => {
    const mm = left == null ? "--" : String(Math.floor(left / 60));
    const ss = left == null ? "--" : String(left % 60).padStart(2, "0");

    return (
        <aside className="sticky top-24 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
                <b>Chi tiết đặt vé</b>
                <span
                    className={`rounded-full px-3 py-0.5 font-bold tabular-nums ${
                        left != null && left <= 60 ? "bg-red-600/30 text-red-300" : "bg-red-600/15 text-red-400"
                    }`}
                >
                    {mm}:{ss}
                </span>
            </div>
            <hr className="my-3 border-white/10" />

            <div className="flex justify-between">
                <span className="text-neutral-400">Ghế đã chọn ({seats.length})</span>
                <b>{fm(ticketAmount)}</b>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
                {seats.map((s) => (
                <span key={s.seatId} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold">
                    {s.seatNumber}
                </span>
                ))}
            </div>
            <hr className="my-3 border-white/10" />

            <div className="flex justify-between">
                <span className="text-neutral-400">Combo bắp nước</span>
                <b>{fm(view.comboAmount)}</b>
            </div>
            {view.lines.length ? (
                view.lines.map((l) => (
                <div key={l.key} className="mt-1.5 flex justify-between gap-3 text-[13px]">
                    <span>{l.quantity}x {l.name}</span>
                    <span>{fm(l.amount)}</span>
                </div>
                ))
            ) : (
                <small className="italic text-neutral-400">Không có combo</small>
            )}
            <hr className="my-3 border-white/10" />

            <div className="flex justify-between">
                <span className="text-neutral-400">Tạm tính</span>
                <span>{fm(ticketAmount + view.comboAmount)}</span>
            </div>
            <div className="mt-1.5 flex justify-between text-green-400">
                <span>
                Giảm giá voucher{view.voucherCode ? <small> ({view.voucherCode})</small> : null}
                </span>
                <span>−{fm(view.discount)}</span>
            </div>
            <hr className="my-3 border-white/10" />

            <div className="flex items-center justify-between">
                <b>Tổng thanh toán</b>
                <span className="text-2xl font-extrabold text-red-400">{fm(view.total)}</span>
            </div>

            <button
                type="button"
                onClick={onAction}
                disabled={busy || !seats.length}
                className="mt-4 w-full rounded-xl bg-gradient-to-b from-red-500 to-red-700 py-2.5 font-semibold text-white shadow-lg shadow-red-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
                {busy ? "Đang xử lý…" : actionLabel}
            </button>
            <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="mt-2 w-full text-center text-xs text-neutral-400 underline-offset-2 hover:text-red-400 hover:underline disabled:opacity-40"
            >
                Hủy đơn và nhả ghế
            </button>
        </aside>
    );
};

export default OrderSummary;