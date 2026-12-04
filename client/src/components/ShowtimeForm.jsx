import { useState } from "react";

const formatDateTime = (value) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });

const ShowtimeForm = ({ movies = [], rooms = [], showtime = null, error = null, submitting = false, onSubmit, onCancel }) => {
  const isEdit = Boolean(showtime);
  const [movieId, setMovieId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [priceNormal, setPriceNormal] = useState(showtime ? String(showtime.priceNormal) : "90000");
  const [priceVip, setPriceVip] = useState(showtime ? String(showtime.priceVip) : "120000");
  const [localError, setLocalError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");
    if (!(Number(priceNormal) > 0) || !(Number(priceVip) > 0)) {
      setLocalError("Giá vé phải lớn hơn 0");
      return;
    }
    if (isEdit) {
      onSubmit({ priceNormal: Number(priceNormal), priceVip: Number(priceVip) });
      return;
    }
    if (!movieId || !roomId || !startTime) {
      setLocalError("Vui lòng chọn phim, phòng và giờ bắt đầu");
      return;
    }
    // Ô datetime-local không có múi giờ; ghép +07:00 vì rạp hoạt động theo giờ Việt Nam.
    onSubmit({ movieId, roomId, startTime: `${startTime}:00+07:00`, priceNormal: Number(priceNormal), priceVip: Number(priceVip) });
  };

  const conflict = error?.data?.conflict;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h2>{isEdit ? "Sửa giá suất chiếu" : "Thêm suất chiếu"}</h2>

      {(error || localError) && (
        <div role="alert" className="alert" style={{ marginBottom: 14 }}>
          <strong>{localError || error.message}</strong>
          {conflict && (
            <p style={{ margin: "6px 0 0" }}>
              Trùng với suất phim «{conflict.movie ?? "không rõ"}»: {formatDateTime(conflict.startTime)} – {formatDateTime(conflict.endTime)}
            </p>
          )}
          {!localError && error?.errors?.length > 0 && (
            <ul>
              {error.errors.map((item) => (
                <li key={`${item.field}-${item.message}`}>{item.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isEdit ? (
        <p className="muted">
          {showtime.movieId?.title} · {showtime.roomId?.name} · {formatDateTime(showtime.startTime)}
        </p>
      ) : (
        <div className="form-grid">
          <div>
            <label htmlFor="st-movie" className="lbl">
              Phim
            </label>
            <select id="st-movie" value={movieId} onChange={(e) => setMovieId(e.target.value)} className="field">
              <option value="">-- Chọn phim --</option>
              {movies.map((movie) => (
                <option key={movie._id} value={movie._id}>
                  {movie.title} ({movie.duration} phút)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="st-room" className="lbl">
              Phòng chiếu
            </label>
            <select id="st-room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className="field">
              <option value="">-- Chọn phòng --</option>
              {rooms.map((room) => (
                <option key={room._id} value={room._id}>
                  {room.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="st-start" className="lbl">
              Giờ bắt đầu
            </label>
            <input id="st-start" type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="field" />
          </div>
        </div>
      )}

      <div className="form-grid">
        <div>
          <label htmlFor="st-normal" className="lbl">
            Giá ghế thường (₫)
          </label>
          <input id="st-normal" type="number" min="1" value={priceNormal} onChange={(e) => setPriceNormal(e.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="st-vip" className="lbl">
            Giá ghế VIP (₫)
          </label>
          <input id="st-vip" type="number" min="1" value={priceVip} onChange={(e) => setPriceVip(e.target.value)} className="field" />
        </div>
      </div>

      <div className="actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} className="btn g">
          Đóng
        </button>
        <button type="submit" disabled={submitting} className="btn">
          {submitting ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
    </form>
  );
};

export default ShowtimeForm;