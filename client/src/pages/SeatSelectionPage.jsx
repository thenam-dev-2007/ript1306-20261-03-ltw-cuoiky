import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import SeatMap from "../components/SeatMap";
import useCountdown from "../hooks/useCountdown";
import useNotify from "../hooks/useNotify";
import useSeatMap from "../hooks/useSeatMap";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cancelBooking, fetchShowtime, syncSeats } from "../services/bookingService";
import { clearSeats, MAX_SEATS, setSeats as setSelectedSeats } from "../store/bookingSlice";

const HOLD_MINUTES = 5; // khớp SEAT_HOLD_DURATION_MS ở backend
const fm = (n) => n.toLocaleString("vi-VN") + "₫";
const timeFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

const SeatSelectionPage = () => {
    const { showtimeId } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const notify = useNotify();

    const ownedRef = useRef(new Set()); // id ghế mình đang chọn, cho useSeatMap phân biệt sự kiện của chính mình
    const selected = useSelector((s) => s.booking.selectedSeats);
    const selectedRef = useRef(selected);
    const selectedIds = useMemo(() => new Set(selected.map((s) => s.seatId)), [selected]);
    const total = useMemo(() => selected.reduce((sum, s) => sum + s.price, 0), [selected]);

    const [showtimeState, setShowtimeState] = useState(() => ({ showtimeId, showtime: null }));
    const showtime = showtimeState.showtimeId === showtimeId ? showtimeState.showtime : null;
    const [holdState, setHoldState] = useState(() => ({ showtimeId, hold: null }));
    const hold = holdState.showtimeId === showtimeId ? holdState.hold : null;
    const setHold = useCallback(
        (nextHold) => setHoldState({ showtimeId, hold: nextHold }),
        [showtimeId]
    );
    const [syncing, setSyncing] = useState(false);
    const holdRef = useRef(null);
    const syncingRef = useRef(false);
    const dirtyRef = useRef(false);

    useLayoutEffect(() => {
        selectedRef.current = selected;
        ownedRef.current = selectedIds;
    }, [selected, selectedIds]);

    useLayoutEffect(() => {
        holdRef.current = hold;
    }, [hold]);

    // Lấy trạng thái từ server làm chuẩn: ghế của mình (is_mine) và hạn giữ
    const adopt = useCallback(
        (list, mine) => {
            const mineSeats = list
                .filter((s) => s.is_mine)
                .map((s) => ({ seatId: String(s.seat_id), seatNumber: s.seat_number, price: s.price }));
            selectedRef.current = mineSeats;
            const mineIds = new Set(mineSeats.map((s) => s.seatId));
            ownedRef.current = mineIds;
            dispatch(setSelectedSeats(mineSeats));
            setHold(
                mine
                    ? { bookingId: mine.booking_id, expiresAt: new Date(mine.hold_expires_at).getTime() }
                    : null
            );
        },
        [dispatch, setHold]
    );

    const handleShowtimeCancelled = useCallback(() => {
        selectedRef.current = [];
        ownedRef.current = new Set();
        dispatch(clearSeats());
        notify.error("Suất chiếu đã bị rạp hủy");
        navigate("/", { replace: true });
    }, [dispatch, navigate, notify]);

    const onMapLoaded = useCallback(
        ({ seats: loadedSeats, myHold: loadedHold }) => adopt(loadedSeats, loadedHold),
        [adopt]
    );
    const { seats, loading, error, reload } = useSeatMap(
        showtimeId,
        ownedRef,
        onMapLoaded,
        handleShowtimeCancelled
    );

    // Vào trang thì bắt đầu sạch; rời trang chỉ bỏ trạng thái hiển thị (ghế vẫn được giữ tới hết hạn)
    useEffect(() => {
        dispatch(clearSeats());
        let active = true;
        fetchShowtime(showtimeId)
            .then((showtimeData) => {
                if (active) setShowtimeState({ showtimeId, showtime: showtimeData });
            })
            .catch(() => {});
        return () => {
            active = false;
            dispatch(clearSeats());
        };
    }, [showtimeId, dispatch]);

    // Gửi danh sách ghế đang chọn lên server. Bấm liên tiếp thì gộp: chỉ một request chạy tại một thời điểm
    const runSync = useCallback(async () => {
        if (syncingRef.current) {
            dirtyRef.current = true;
            return;
        }
        syncingRef.current = true;
        setSyncing(true);
        try {
            do {
                dirtyRef.current = false;
                const ids = selectedRef.current.map((s) => s.seatId);
                const res = await syncSeats(showtimeId, ids);
                setHold(
                    res.data
                        ? { bookingId: res.data._id, expiresAt: new Date(res.hold_expires_at).getTime() }
                        : null
                );
            } while (dirtyRef.current);
        } catch (e) {
            // Ví dụ 409: "Ghế A1 đã có người đặt". Thay đổi bị từ chối, lấy lại trạng thái chuẩn từ server
            notify.error(e.message);
            dirtyRef.current = false;
            await reload();
        } finally {
            syncingRef.current = false;
            setSyncing(false);
        }
    }, [showtimeId, notify, reload, setHold]);

    const onToggle = useCallback(
        (seat) => {
            if (seat.status !== "AVAILABLE" && !seat.is_mine) return;
            const id = String(seat.seat_id);
            const cur = selectedRef.current;

            let next;
            if (cur.some((s) => s.seatId === id)) {
                next = cur.filter((s) => s.seatId !== id);
            } else {
                if (cur.length >= MAX_SEATS) {
                    notify.error(`Chỉ được chọn tối đa ${MAX_SEATS} ghế mỗi đơn`);
                    return;
                }
                next = [...cur, { seatId: id, seatNumber: seat.seat_number, price: seat.price }];
            }

            // Cập nhật giao diện ngay (optimistic), rồi đồng bộ lên server
            selectedRef.current = next;
            ownedRef.current = new Set(next.map((s) => s.seatId));
            dispatch(setSelectedSeats(next));
            runSync();
        },
        [dispatch, notify, runSync]
    );

    const clearAll = () => {
        selectedRef.current = [];
        ownedRef.current = new Set();
        dispatch(clearSeats());
        runSync();
    };

    // Hết giờ: bỏ chọn, nhả ghế phía server (best-effort) và tải lại sơ đồ
    const left = useCountdown(hold?.expiresAt ?? null, () => {
        const bookingId = holdRef.current?.bookingId;
        selectedRef.current = [];
        ownedRef.current = new Set();
        dispatch(clearSeats());
        setHold(null);
        if (bookingId) cancelBooking(bookingId).catch(() => {});
        notify.error("Hết thời gian giữ ghế, ghế đã được nhả");
        navigate("/", { replace: true }); // hết giờ thì quay về trang chủ
    });

    const handleContinue = () => {
        if (!hold || !selected.length || syncing) return;
        navigate(`/booking/${hold.bookingId}/combos`);
    };

    const showTimer = hold && left != null;
    const mm = showTimer ? String(Math.floor(left / 60)) : "";
    const ss = showTimer ? String(left % 60).padStart(2, "0") : "";

    if (loading) return <p className="page-container py-20 text-center text-neutral-400">Đang tải sơ đồ ghế…</p>;

    // Chỉ thay cả trang bằng lỗi khi chưa có sơ đồ; lỗi tải lại thì giữ nguyên trang và lựa chọn
    if (error && !seats.length) {
        return (
            <div className="page-container py-20 text-center">
                <p className="text-red-400">{error}</p>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm transition hover:border-red-400"
                >
                    <ArrowLeft className="icon" size={16} /> Quay lại
                </button>
            </div>
        );
    }

    return (
        <section className="page-container section-block">
            {showtime && (
                <div className="mb-4">
                    <h1 className="text-2xl font-extrabold">{showtime.movieId?.title}</h1>
                    <p className="text-sm text-neutral-400">
                        {showtime.roomId?.name} · {timeFmt.format(new Date(showtime.startTime))}
                    </p>
                </div>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
                <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold">Sơ đồ ghế ngồi</h2>
                            <p className="text-xs text-neutral-400">Chọn tối đa {MAX_SEATS} ghế trong một lần đặt</p>
                        </div>
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                            Đã chọn: <b>{selected.length}</b> / {MAX_SEATS}
                        </span>
                    </div>
                    <SeatMap seats={seats} selectedIds={selectedIds} onToggle={onToggle} />
                </div>

                <aside className="sticky top-24 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                    <div className="flex items-center justify-between">
                        <b>Chi tiết đặt vé</b>
                        {showTimer && (
                            <span
                                className={`rounded-full px-3 py-0.5 font-bold tabular-nums ${
                                    left <= 60 ? "bg-red-600/30 text-red-300" : "bg-red-600/15 text-red-400"
                                }`}
                            >
                                {mm}:{ss}
                            </span>
                        )}
                    </div>
                    <hr className="my-3 border-white/10" />

                    <div className="flex justify-between">
                        <span className="text-neutral-400">Ghế đã chọn ({selected.length})</span>
                        <b>{fm(total)}</b>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.length ? (
                            selected.map((s) => (
                                <span key={s.seatId} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold">
                                    {s.seatNumber}
                                </span>
                            ))
                        ) : (
                            <small className="italic text-neutral-400">Chưa chọn ghế nào</small>
                        )}
                    </div>
                    {selected.length > 0 && (
                        <button
                            type="button"
                            onClick={clearAll}
                            className="mt-2 text-xs text-neutral-400 underline-offset-2 hover:text-red-400 hover:underline"
                        >
                            Bỏ chọn tất cả
                        </button>
                    )}
                    <hr className="my-3 border-white/10" />

                    <div className="flex items-center justify-between">
                        <b>Tổng thanh toán</b>
                        <span className="text-2xl font-extrabold text-red-400">{fm(total)}</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleContinue}
                        disabled={!selected.length || !hold || syncing}
                        className="mt-4 w-full rounded-xl bg-gradient-to-b from-red-500 to-red-700 py-2.5 font-semibold text-white shadow-lg shadow-red-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        {syncing ? "Đang giữ ghế…" : <>Tiếp tục chọn Bắp &amp; Nước <ArrowRight className="icon" size={16} /></>}
                    </button>
                </aside>
            </div>
        </section>
    );
};

export default SeatSelectionPage;