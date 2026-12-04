import { createSlice } from "@reduxjs/toolkit";

export const MAX_SEATS = 8;

const bookingSlice = createSlice({
    name: "booking",
    initialState: { selectedSeats: [] }, // [{ seatId, seatNumber, price }]
    reducers: {
        toggleSeat(state, { payload }) {
            const i = state.selectedSeats.findIndex((s) => s.seatId === payload.seatId);
            if (i >= 0) state.selectedSeats.splice(i, 1);
            else if (state.selectedSeats.length < MAX_SEATS) state.selectedSeats.push(payload);
        },
        setSeats(state, { payload }) {
            state.selectedSeats = payload;
        },
        removeSeats(state, { payload: ids }) {
            state.selectedSeats = state.selectedSeats.filter((s) => !ids.includes(s.seatId));
        },
        clearSeats(state) {
            state.selectedSeats = [];
        },
    },
});

export const { toggleSeat, setSeats, removeSeats, clearSeats } = bookingSlice.actions;
export default bookingSlice.reducer;