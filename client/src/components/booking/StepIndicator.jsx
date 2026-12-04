import { Fragment } from "react";
import { Check } from "lucide-react";

const STEPS = ["Chọn Ghế", "Bắp & Nước", "Xác Nhận"];

const StepIndicator = ({ current }) => (
    <div className="flex items-center gap-2.5">
        {STEPS.map((label, i) => {
            const n = i + 1;
            const done = n < current;
            const on = n === current;
            return (
                <Fragment key={label}>
                    {i > 0 && <i className="h-0.5 w-6 rounded bg-white/10" />}
                    <div
                        className={`flex items-center gap-2 text-sm font-semibold ${
                        on ? "text-red-400" : done ? "text-green-400" : "text-neutral-400"
                        }`}
                    >
                        <b
                            className={`grid h-7 w-7 place-items-center rounded-full border text-[13px] transition ${
                                on
                                ? "scale-110 border-transparent bg-gradient-to-b from-red-500 to-red-700 text-white"
                                : done
                                    ? "border-green-500 bg-green-500 text-green-950"
                                    : "border-white/10 bg-white/5"
                            }`}
                        >
                            {done ? <Check size={14} strokeWidth={2.5} /> : n}
                        </b>
                        <span className={on ? "" : "hidden sm:inline"}>{label}</span>
                    </div>
                </Fragment>
        );
        })}
    </div>
);

export default StepIndicator;