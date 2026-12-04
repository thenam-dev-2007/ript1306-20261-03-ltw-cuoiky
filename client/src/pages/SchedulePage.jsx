import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { showtimeService } from "../services";
import AsyncContent from "../components/AsyncContent";
import EmptyState from "../components/EmptyState";

const DAYS_AHEAD = 7;
const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toLabel = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
const formatTime = (value) => new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const buildDays = () => Array.from({ length: DAYS_AHEAD }, (_, i) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + i);
  return { key: toKey(d), label: toLabel(d) };
});

const EMPTY = [];

const SchedulePage = () => {
  const days = useMemo(() => buildDays(), []);
  const [selected, setSelected] = useState(days[0].key);

  const { data, loading, error, refetch } = useFetch(
    (config) => showtimeService.getShowtimes({ date: selected }, config),
    [selected]
  );
  const showtimes = data?.showtimes ?? EMPTY;

  // Gộp các suất chiếu theo phim, giữ thứ tự giờ chiếu tăng dần
  const movies = useMemo(() => {
    const groups = new Map();
    showtimes.forEach((showtime) => {
      const movie = showtime.movieId;
      if (!movie?._id) return;
      if (!groups.has(movie._id)) groups.set(movie._id, { movie, showtimes: [] });
      groups.get(movie._id).showtimes.push(showtime);
    });
    return [...groups.values()];
  }, [showtimes]);

  return (
    <section className="page-container schedule-page">
      <div className="page-heading">
        <div className="section-title"><h1>Lịch chiếu</h1></div>
        <div className="schedule-tabs" role="tablist" aria-label="Chọn ngày chiếu">
          {days.map((day) => (
            <button
              key={day.key}
              type="button"
              role="tab"
              aria-selected={selected === day.key}
              className={`schedule-tab${selected === day.key ? " is-active" : ""}`}
              onClick={() => setSelected(day.key)}
            >
              {day.label}
            </button>
          ))}
        </div>
      </div>

      <AsyncContent
        loading={loading}
        error={error}
        onRetry={refetch}
        isEmpty={movies.length === 0}
        empty={<EmptyState title="Chưa có suất chiếu" description="Ngày này chưa có suất chiếu nào, hãy chọn ngày khác." />}
      >
        <div className="schedule-grid">
          {movies.map(({ movie, showtimes: list }) => (
            <article className="schedule-card" key={movie._id}>
              <Link className="schedule-card__poster" to={`/movies/${movie._id}`} aria-label={`Chi tiết phim ${movie.title}`}>
                {movie.posterUrl
                  ? <img src={movie.posterUrl} alt={`Poster phim ${movie.title}`} loading="lazy" />
                  : <span>{movie.title}</span>}
              </Link>
              <div className="schedule-card__body">
                <p className="schedule-card__meta">
                  {(movie.genre || []).join(", ")}
                  {movie.duration ? <span>{movie.duration} phút</span> : null}
                </p>
                <h2 className="schedule-card__title"><Link to={`/movies/${movie._id}`}>{movie.title}</Link></h2>
                <p className="schedule-card__label">Lịch chiếu</p>
                <div className="schedule-card__times">
                  {list.map((showtime) => (
                    <Link className="schedule-time" key={showtime._id} to={`/showtimes/${showtime._id}/seats`}>
                      {formatTime(showtime.startTime)}
                    </Link>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </AsyncContent>
    </section>
  );
};

export default SchedulePage;