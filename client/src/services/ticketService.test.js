import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "./api";
import { ticketService } from "./ticketService";

vi.mock("./api", () => ({
  default: {
    get: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
  },
  cleanParams: (params) => Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value !== null && value !== undefined)
  ),
}));

describe("ticketService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requests the current user's tickets with non-empty query params", async () => {
    const response = { data: { tickets: [] } };
    api.get.mockResolvedValue(response);

    await expect(ticketService.getMyTickets({ page: 1, search: "" })).resolves.toBe(response.data);
    expect(api.get).toHaveBeenCalledWith("/bookings/my-tickets", {
      params: { page: 1 },
    });
  });

  it("cancels a booking through the user's ticket endpoint", async () => {
    const response = { data: { message: "cancelled" } };
    api.delete.mockResolvedValue(response);

    await expect(ticketService.cancel("booking-id")).resolves.toBe(response.data);
    expect(api.delete).toHaveBeenCalledWith("/bookings/my-tickets/booking-id");
  });

  it("cancels a single ticket by id", async () => {
    const response = { data: { success: true } };
    api.patch.mockResolvedValue(response);

    await expect(ticketService.cancelTicket("ticket-id")).resolves.toBe(response.data);
    expect(api.patch).toHaveBeenCalledWith("/tickets/ticket-id/cancel");
  });
});
