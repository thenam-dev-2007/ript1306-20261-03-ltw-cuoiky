import axios from "axios";

export const TOKEN_KEY = "token";


export class ApiError extends Error {
  constructor({ status, message, errors = [], data = null }) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = không kết nối được server
    this.errors = errors; // lỗi validate theo từng trường
    this.data = data; // toàn bộ body lỗi 
  }
}

// Bỏ các tham số rỗng
export const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL ?? "http://localhost:3000/api").replace(/\/+$/, ""),
  headers: { "Content-Type": "application/json" },
  timeout: 60000,
  withCredentials: true,
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

// Các URL không bao giờ thử refresh (không cần token hoặc chính là refresh)
const NO_REFRESH_URLS = ["/auth/login", "/auth/register", "/auth/refresh"];

// Một promise dùng chung: nhiều request cùng hết hạn thì chỉ gọi refresh MỘT lần
let refreshPromise = null;

const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${api.defaults.baseURL}/auth/refresh`, {}, {
        timeout: 60000,
        withCredentials: true,
        headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` },
      })
      .then(({ data }) => {
        const accessToken = data.accessToken ?? data.token;
        if (!accessToken) throw new Error("Phản hồi refresh không có access token");
        localStorage.setItem(TOKEN_KEY, accessToken);
        return accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

// tự gắn token vào header trước khi gửi
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// chuẩn hóa lỗi, và xử lý 401 sau nhận
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const { response, config } = error;
    const status = response?.status ?? 0;

    // Chỉ coi là "token hết hạn" khi request CÓ gửi token
    // Nếu không, đăng nhập sai mật khẩu (cũng 401) sẽ bị đá về trang đăng nhập một cách vô nghĩa
    if (status === 401 && config?.headers?.Authorization && !NO_REFRESH_URLS.includes(config.url)) {
      // Token hết hạn: thử đổi token một lần rồi gửi lại request gốc
      if (!config._retry) {
        config._retry = true;
        let accessToken = null;
        try {
          accessToken = await refreshAccessToken();
        } catch {
          // refresh hỏng: rơi xuống bên dưới để đăng xuất
        }
        if (accessToken) {
          config.headers.Authorization = `Bearer ${accessToken}`;
          return api(config);
        }
      }
      // Đã thử lại mà vẫn 401, hoặc refresh thất bại → hết phiên
      if (unauthorizedHandler) unauthorizedHandler();
    }

    return Promise.reject(
      new ApiError({
        status,
        message:
          response?.data?.errors?.[0]?.message ??
          response?.data?.message ??
          (response ? "Có lỗi xảy ra, vui lòng thử lại" : "Không kết nối được máy chủ"),
        errors: response?.data?.errors ?? [],
        data: response?.data ?? null,
      })
    );
  }
);

export default api;