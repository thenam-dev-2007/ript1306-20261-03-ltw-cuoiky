import { fm } from "./format";
import { ArrowLeft, Popcorn } from "lucide-react";

const QtyBtn = ({ children, ...props }) => (
  <button
    type="button"
    {...props}
    className="h-7 w-7 rounded-full border border-white/10 bg-white/5 transition hover:scale-110 hover:border-red-400 disabled:cursor-not-allowed disabled:opacity-40"
  >
    {children}
  </button>
);

const ComboStep = ({ combos, qty, onChange, onChangeSeats, busy }) => (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
            <div>
                <h2 className="text-lg font-bold">Chọn Combo Bắp & Nước</h2>
                <p className="text-xs text-neutral-400">
                Thưởng thức điện ảnh trọn vẹn hơn với ưu đãi bắp nước nóng hổi
                </p>
            </div>
            <button
                type="button"
                onClick={onChangeSeats}
                disabled={busy}
                className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm transition hover:border-red-400 disabled:opacity-40"
            >
                <ArrowLeft className="icon" size={16} /> Đổi ghế
            </button>
            </div>

            {combos.length === 0 && (
                <p className="py-10 text-center text-neutral-400">Hiện chưa có combo nào. Bạn có thể bỏ qua bước này.</p>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {combos.map((c) => {
                    const q = qty[c._id] || 0;
                    return (
                        <div
                            key={c._id}
                            className={`flex flex-col justify-between gap-3 rounded-2xl border bg-white/5 p-3 transition hover:-translate-y-0.5 ${
                            q ? "border-red-400 shadow-lg shadow-red-600/30" : "border-white/10"
                            }`}
                        >
                            {c.imageUrl ? (
                            <img src={c.imageUrl} alt={c.name} className="aspect-[16/10] w-full rounded-xl object-cover" />
                            ) : (
                            <div className="grid aspect-[16/10] w-full place-items-center rounded-xl bg-white/10 text-neutral-400"><Popcorn size={40} strokeWidth={1.5} /></div>
                            )}
                            <div>
                            <b>{c.name}</b>
                            {c.description && <p className="text-xs text-neutral-400">{c.description}</p>}
                            </div>
                            <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                            <b className="text-amber-400">{fm(c.price)}</b>
                            <span className="flex items-center gap-2.5">
                                <QtyBtn aria-label={`Giảm ${c.name}`} disabled={q === 0} onClick={() => onChange(c._id, -1)}>−</QtyBtn>
                                <span className="w-4 text-center tabular-nums">{q}</span>
                                <QtyBtn aria-label={`Thêm ${c.name}`} disabled={q >= 20} onClick={() => onChange(c._id, 1)}>+</QtyBtn>
                            </span>
                            </div>
                        </div>
                    );
                })}
        </div>
    </div>
);

export default ComboStep;