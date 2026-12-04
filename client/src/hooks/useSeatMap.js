import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSeatMap } from "../services/bookingService";
import { getSocket } from "../services/socket";

const applyUpdate = (seats, { seatIds, status }, owned) => {
    const ids = new Set(seatIds);
    return seats.map((seat) => {
        const id = String(seat.seat_id);
        if (!ids.has(id)) return seat;
        const mine = status === "LOCKED" && (owned?.has(id) || seat.is_mine);
        return { ...seat, status, is_mine: Boolean(mine) };
    });
};

export default function useSeatMap(showtimeId, ownedRef, onLoaded, onCancelled) {
    const [mapState, setMapState] = useState(() => ({
        showtimeId,
        seats: [],
        myHold: null,
        loading: true,
        error: "",
    }));
    const currentMap = mapState.showtimeId === showtimeId
        ? mapState
        : { showtimeId, seats: [], myHold: null, loading: true, error: "" };

    const requestRef = useRef(0);
    const pendingRef = useRef(null);
    const latestOwnedRef = useRef(ownedRef);
    const onLoadedRef = useRef(onLoaded);
    const onCancelledRef = useRef(onCancelled);

    useEffect(() => {
        latestOwnedRef.current = ownedRef;
        onLoadedRef.current = onLoaded;
        onCancelledRef.current = onCancelled;
    }, [ownedRef, onLoaded, onCancelled]);

    const reload = useCallback(async () => {
        const id = ++requestRef.current;
        pendingRef.current = [];
        try {
            const data = await fetchSeatMap(showtimeId);
            if (id !== requestRef.current) return null;
            const merged = pendingRef.current.reduce(
                (seats, event) => applyUpdate(seats, event, latestOwnedRef.current?.current),
                data.seats
            );
            const myHold = data.my_hold ?? null;
            setMapState({
                showtimeId,
                seats: merged,
                myHold,
                loading: false,
                error: "",
            });
            onLoadedRef.current?.({ seats: merged, myHold });
            return { seats: merged, myHold };
        } catch (error) {
            if (id !== requestRef.current) return null;
            setMapState({
                showtimeId,
                seats: [],
                myHold: null,
                loading: false,
                error: error.message || "Không tải được sơ đồ ghế",
            });
            return null;
        } finally {
            if (id === requestRef.current) pendingRef.current = null;
        }
    }, [showtimeId]);

    useEffect(() => {
        const socket = getSocket();
        const room = String(showtimeId);
        const join = () => socket.emit("showtime:join", room);

        const onUpdate = (event) => {
            if (event.showtimeId !== room) return;
            pendingRef.current?.push(event);
            setMapState((previous) => {
                const base = previous.showtimeId === showtimeId
                    ? previous
                    : { showtimeId, seats: [], myHold: null, loading: true, error: "" };
                return {
                    ...base,
                    seats: applyUpdate(base.seats, event, latestOwnedRef.current?.current),
                };
            });
        };
        const onShowtimeCancelled = (event) => {
            if (event.showtimeId === room) onCancelledRef.current?.();
        };

        join();
        reload();
        socket.on("connect", join);
        socket.io.on("reconnect", reload);
        socket.on("seats:updated", onUpdate);
        socket.on("showtime:cancelled", onShowtimeCancelled);

        return () => {
            requestRef.current += 1;
            pendingRef.current = null;
            socket.emit("showtime:leave", room);
            socket.off("connect", join);
            socket.io.off("reconnect", reload);
            socket.off("seats:updated", onUpdate);
            socket.off("showtime:cancelled", onShowtimeCancelled);
        };
    }, [showtimeId, reload]);

    return { ...currentMap, reload };
}
