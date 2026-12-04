import api from "./api";

// Bóc dữ liệu cho cả hai kiểu: api trả response hay trả thẳng body
const payload = (res) => {
  const body = res?.data ?? res;
  return body?.success !== undefined && body.data !== undefined ? body.data : body;
};

const path = (code) => `/tickets/verify/${encodeURIComponent(code)}`;

export const checkInService = {
  // Bước 1: tra vé, không đổi dữ liệu → { valid, state, reason, ticket }
  lookup: (code) => api.get(path(code)).then(payload),
  // Bước 2: xác nhận cho vào (valid → used). method: "code" | "qr"
  confirm: (code, method = "code") => api.patch(path(code), { method }).then(payload),
};