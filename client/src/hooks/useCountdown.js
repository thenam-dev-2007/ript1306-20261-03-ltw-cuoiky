import { useEffect, useRef, useState } from "react";

const secondsUntil = (deadline) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

// deadline: timestamp (ms) hoặc null (chưa biết). Trả về số giây còn lại, null nếu chưa có mốc.
export default function useCountdownTo(deadline, onExpire) {
    const cb = useRef(onExpire);
    const firedFor = useRef(null); // tránh gọi 2 lần (StrictMode)
    const [left, setLeft] = useState(() => (deadline ? secondsUntil(deadline) : null));

    useEffect(() => {
        cb.current = onExpire;
    }, [onExpire]);

    useEffect(() => {
        if (!deadline) return undefined;

        const tick = () => {
        const s = secondsUntil(deadline);
        setLeft(s);
        if (s === 0) {
            clearInterval(id);
            if (firedFor.current !== deadline) {
                firedFor.current = deadline;
                cb.current();
            }
        }
        };
        const id = setInterval(tick, 1000);
        tick();
        return () => clearInterval(id); // cleanup
    }, [deadline]);

    return left;
}