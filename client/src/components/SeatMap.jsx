import { memo, useMemo } from "react";
import { Clock, X } from "lucide-react";

const TYPE_STYLE = {
    normal: "border-blue-500",
    vip: "border-amber-400 text-amber-400",
};

const Seat = memo(function Seat({ seat, selected, onToggle }) {
    const sold = seat.status === "BOOKED" || seat.status === "CANCELLED";
    // Ghế của chính bạn (đơn đang chờ) vẫn chọn lại được; chỉ ghế người khác giữ mới bị khóa
    const mine = seat.status === "LOCKED" && seat.is_mine;
    const held = seat.status === "LOCKED" && !seat.is_mine;
    const disabled = sold || held;
    const typeCls = TYPE_STYLE[seat.seat_type] ?? TYPE_STYLE.normal;

    let cls = `${typeCls} bg-white/5 text-neutral-400 hover:-translate-y-0.5 hover:border-red-400`;
    if (mine) cls = `${typeCls} bg-red-500/15 ring-1 ring-red-400/60 hover:-translate-y-0.5`;
    if (selected) cls = "border-transparent bg-gradient-to-b from-red-400 to-red-600 text-white scale-110 shadow-lg shadow-red-600/40";
    if (held) cls = "border-white/10 bg-white/10 text-neutral-500 cursor-not-allowed";
    if (sold) cls = "border-white/10 bg-white/10 opacity-50 cursor-not-allowed";

    const title = sold
        ? `${seat.seat_number} · Đã đặt`
        : held
        ? `${seat.seat_number} · Đang có người giữ`
        : mine
        ? `${seat.seat_number} · Bạn đang giữ, chọn lại để tiếp tục đặt`
        : `${seat.seat_number} · ${seat.price.toLocaleString("vi-VN")}₫`;

    return (
        <button
            type="button"
            disabled={disabled}
            aria-label={`Ghế ${seat.seat_number}`}
            aria-pressed={selected}
            title={title}
            onClick={() => onToggle(seat)}
            className={`inline-flex h-8 w-9 items-center justify-center rounded-t-xl rounded-b-md border text-[10px] transition ${cls}`}
        >
            {sold ? <X size={14} strokeWidth={2} /> : held ? <Clock size={14} strokeWidth={2} /> : seat.seat_number}
        </button>
    );
});

export default function SeatMap({ seats, selectedIds, onToggle }) {
    const rows = useMemo(() => {
        const byRow = new Map();
        for (const s of seats) {
            if (!byRow.has(s.seat_row)) byRow.set(s.seat_row, []);
            byRow.get(s.seat_row).push(s);
        }
        return [...byRow.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([row, list]) => {
                list.sort((a, b) => a.seat_col - b.seat_col);
                return {
                    row,
                    label: list[0].seat_number.replace(/\d+$/, ""), // "A1" → "A"
                    list,
                    aisleAt: list.length >= 8 ? Math.floor(list.length / 2) : -1, // lối đi giữa
                };
            });
    }, [seats]);

    return (
        <div>
            <div className="mx-auto mt-5 h-2 max-w-md rounded-t-[50%] bg-gradient-to-b from-red-400 to-red-600/10 shadow-[0_18px_40px_rgba(229,33,46,.45)]" />
            <p className="mb-4 text-center text-[11px] tracking-[.3em] text-neutral-400">MÀN HÌNH CHIẾU</p>

            <div className="overflow-x-auto py-3">
                {rows.map((r) => (
                    <div key={r.row} className="mx-auto mb-2 flex w-max items-center gap-1.5">
                        <span className="w-5 text-xs text-neutral-400">{r.label}</span>
                        {r.list.map((s, i) => (
                            <div key={s.seat_id} className={i === r.aisleAt ? "ml-3" : ""}>
                                <Seat seat={s} selected={selectedIds.has(String(s.seat_id))} onToggle={onToggle} />
                            </div>
                        ))}
                        <span className="w-5 text-xs text-neutral-400">{r.label}</span>
                    </div>
                ))}
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-4 text-xs text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                    <i className="inline-block h-3.5 w-3.5 rounded border border-blue-500" />
                    Thường
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <i className="inline-block h-3.5 w-3.5 rounded border border-amber-400" />
                    VIP
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <i className="inline-block h-3.5 w-3.5 rounded bg-red-500" />
                    Đang chọn
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-white/10 bg-white/10 text-neutral-400">
                        <Clock size={11} strokeWidth={2} />
                    </span>
                    Đang giữ
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-white/10 bg-white/10 opacity-60">
                        <X size={11} strokeWidth={2} />
                    </span>
                    Đã đặt
                </span>
            </div>
        </div>
    );
}