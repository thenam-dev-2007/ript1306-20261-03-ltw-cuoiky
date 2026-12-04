import { io } from "socket.io-client";
import api, { TOKEN_KEY } from "./api";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || new URL(apiUrl, window.location.origin).origin;

let socket = null;
let retriedAuth = false;

export const getSocket = () => {
    if (!socket) {
        socket = io(SOCKET_URL, {
            transports: ["websocket", "polling"],
            timeout: 60000,
            // Gọi lại mỗi lần (tái) kết nối nên luôn lấy token mới nhất
            auth: (cb) => cb({ token: localStorage.getItem(TOKEN_KEY) }),
        });
        socket.on("connect", () => {
            retriedAuth = false;
        });
        socket.on("connect_error", async (err) => {
            // Server từ chối (token hết hạn): gọi một API để interceptor tự refresh token rồi nối lại một lần
            if (err.message !== "unauthorized" || retriedAuth) return;
            retriedAuth = true;
            try {
                await api.get("/auth/me");
                socket.connect();
            } catch {
                /* hết phiên: AuthContext sẽ đăng xuất */
            }
        });
    }
    return socket;
};

export const disconnectSocket = () => {
    socket?.disconnect();
    socket = null;
};