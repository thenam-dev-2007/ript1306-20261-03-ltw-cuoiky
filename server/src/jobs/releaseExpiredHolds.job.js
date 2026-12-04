import cron from "node-cron";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";

let running = false;

const releaseExpiredHoldsJob = () => {
    const task = cron.schedule("* * * * *", async () => {
        if (running) return; // tránh chạy chồng
        running = true;

        try {
            const { releasedSeats, cancelledBookings } =
                await ShowtimeSeatService.releaseExpiredHolds();

            if (releasedSeats > 0 || cancelledBookings > 0) {
                console.log(
                    `[hold-cleanup] released ${releasedSeats} seats, cancelled ${cancelledBookings} bookings`
                );
            }
        } catch (error) {
            console.error("[hold-cleanup] failed:", error);
        } finally {
            running = false;
        }
    });

    return task; // để gọi task.stop() khi shutdown
};

export default releaseExpiredHoldsJob;