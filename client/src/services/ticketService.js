import api, { cleanParams } from "./api";

export const ticketService = {
  getMyTickets: async (params = {}, config = {}) => {
    const { data } = await api.get("/bookings/my-tickets", {
      params: cleanParams(params),
      ...config,
    });
    return data;
  },
  cancel: async (id) => {
    const { data } = await api.delete(`/bookings/my-tickets/${id}`);
    return data;
  },
  cancelTicket: async (ticketId) => {
    const { data } = await api.patch(`/tickets/${ticketId}/cancel`);
    return data;
  },
};
