import api from "./api";

export const authService = {
  register: async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    return data;
  },
  getMe: async () => {
    const { data } = await api.get("/auth/me");
    return data;
  },
  logout: async () => {
    const { data } = await api.post("/auth/logout");
    return data;
  },
  verifyEmail: async (payload) => {
    const { data } = await api.post("/auth/verify-email", payload);
    return data;
  },
  resendOtp: async (payload) => {
    const { data } = await api.post("/auth/resend-otp", payload);
    return data;
  },
  forgotPassword: async (payload) => {
    const { data } = await api.post("/auth/forgot-password", payload);
    return data;
  },
  verifyResetOtp: async (payload) => {
    const { data } = await api.post("/auth/verify-reset-otp", payload);
    return data;
  },
  resetPassword: async (payload) => {
    const { data } = await api.post("/auth/reset-password", payload);
    return data;
  },
};
