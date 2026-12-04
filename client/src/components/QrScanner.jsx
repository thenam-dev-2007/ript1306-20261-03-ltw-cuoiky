import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

const REGION_ID = "checkin-qr-reader";
const SCAN_CONFIG = {
    fps: 10,
    qrbox: (width, height) => {
        const size = Math.floor(Math.min(width, height) * 0.7);
        return { width: size, height: size };
    },
};

// StrictMode (dev) mount, unmount, mount rất nhanh: chờ lần tắt camera trước xong rồi mới bật lại
let lastTeardown = Promise.resolve();

const describeError = (err) => {
    const name = err?.name ?? "";
    const text = String(err?.message ?? err ?? "");
    if (name === "NotAllowedError" || /permission|denied/i.test(text)) {
        return "Bạn chưa cho phép dùng camera. Hãy cấp quyền camera cho trang này rồi thử lại.";
    }
    if (name === "NotFoundError" || /no camera|not found/i.test(text)) {
        return "Không tìm thấy camera trên thiết bị này.";
    }
    if (name === "NotReadableError") return "Camera đang được ứng dụng khác sử dụng.";
    return "Không mở được camera. Bạn vẫn có thể dùng tab «Nhập mã».";
};

// paused: vẫn bật camera nhưng bỏ qua kết quả quét (đang xử lý hoặc đang hiện kết quả)
export default function QrScanner({ onScan, paused = false }) {
    const onScanRef = useRef(onScan);
    const pausedRef = useRef(paused);

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        pausedRef.current = paused;
    }, [paused]);

    const insecure = typeof window !== "undefined" && !window.isSecureContext;
    const [status, setStatus] = useState(insecure ? "error" : "starting"); // starting | ready | error
    const [message, setMessage] = useState(
        insecure ? "Camera chỉ hoạt động trên HTTPS hoặc localhost. Hãy dùng tab «Nhập mã» hoặc mở trang bằng HTTPS." : ""
    );

    useEffect(() => {
        if (insecure) return undefined;

        let cancelled = false;
        const scanner = new Html5Qrcode(REGION_ID);
        const handleDecoded = (text) => {
            if (!pausedRef.current) onScanRef.current(text);
        };

        const begin = async () => {
            if (cancelled) return false;
            try {
                try {
                await scanner.start({ facingMode: "environment" }, SCAN_CONFIG, handleDecoded, () => {});
                } catch (first) {
                    // Máy tính không có camera sau: dùng camera đầu tiên tìm được
                    const cameras = await Html5Qrcode.getCameras();
                    if (!cameras.length) throw first;
                    await scanner.start(cameras[0].id, SCAN_CONFIG, handleDecoded, () => {});
                }
                if (!cancelled) setStatus("ready");
                return true;
        } 
        catch (err) {
            if (!cancelled) {
                setStatus("error");
                setMessage(describeError(err));
            }
            return false;
        }
        };

        const started = lastTeardown.then(begin);
        return () => {
            cancelled = true;
            lastTeardown = started
                .then((ok) => (ok ? scanner.stop().then(() => scanner.clear()) : null))
                .catch(() => {});
        };
    }, [insecure]);

    return (
        <div className="qr-scanner">
        <div id={REGION_ID} />
            {status === "starting" && <p className="qr-scanner__status">Đang mở camera…</p>}
            {status === "error" && (
                <p className="qr-scanner__status qr-scanner__status--error" role="alert">{message}</p>
            )}
        </div>
    );
}