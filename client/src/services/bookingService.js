import api from "./api";

export const fetchBooking = (bookingId) =>
  api.get(`/bookings/${bookingId}`).then((r) => r.data); // { data: booking, hold_expires_at }

export const fetchBookingSeats = (bookingId) =>
  api.get(`/bookings/${bookingId}/seats`).then((r) => r.data.data); // { seats, ticket_amount }

export const fetchCombos = () => api.get("/combos").then((r) => r.data.combos);

export const fetchAvailableVouchers = () =>
    api.get("/vouchers/available").then((r) => r.data.vouchers);

// combos: [{ comboId, quantity }]; gửi [] để xóa hết
export const saveCombos = (bookingId, combos) =>
    api.put(`/bookings/${bookingId}/combos`, { combos }).then((r) => r.data);

export const applyVoucher = (bookingId, code) =>
    api.post(`/bookings/${bookingId}/voucher`, { code }).then((r) => r.data);

export const removeVoucher = (bookingId) =>
    api.delete(`/bookings/${bookingId}/voucher`).then((r) => r.data);

export const confirmBooking = (bookingId, recipient) =>
    api.post(`/bookings/${bookingId}/confirm`, recipient).then((r) => r.data);

export const fetchSeatMap = (showtimeId) =>
  api.get(`/showtimes/${showtimeId}/seats`).then((r) => r.data.data ?? r.data);

export const fetchShowtime = (showtimeId) =>
  api.get(`/showtimes/${showtimeId}`).then((r) => r.data.showtime);

export const syncSeats = (showtimeId, seatIds) =>
  api.put("/bookings/hold", { showtimeId, seatIds }).then((r) => r.data);

export const cancelBooking = (bookingId) =>
  api.post(`/bookings/${bookingId}/cancel`).then((r) => r.data);