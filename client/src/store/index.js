import { configureStore } from "@reduxjs/toolkit";
import bookingReducer from "./bookingSlice";

const store = configureStore({
  reducer: {
    app: (state = {}) => state,
    booking: bookingReducer,
  },
});

export default store;