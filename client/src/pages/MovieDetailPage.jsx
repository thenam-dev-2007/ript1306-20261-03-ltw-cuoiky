import { useMemo, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import EmptyState from "../components/EmptyState";
import AsyncContent from "../components/AsyncContent";
import Modal from "../components/Modal";
import { ArrowLeft, ArrowRight, Play } from "lucide-react";

const formatTime = (value) => new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

const formatDate = (value) => new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
}).format(new Date(value));

const formatFullDate = (value) => new Intl.DateTimeFormat("vi-VN").format(new Date(value));

const STATUS_LABEL = { nowShowing: "Đang chiếu", comingSoon: "Sắp chiếu", ended: "Đã kết thúc" };
const FALLBACK_BACKGROUND = "linear-gradient(135deg, #331a25, #671e32)";
const EMPTY_SHOWTIMES = [];

const MovieDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const movieState = useFetch(
    (config) => movieService.getMovieById(id, config),
    [id]
  );
  const showtimeState = useFetch(
    (config) => showtimeService.getShowtimes({ movieId: id }, config),
    [id]
  );

  const movie = movieState.data?.movie;
  const showtimes = showtimeState.data?.showtimes ?? EMPTY_SHOWTIMES;

  // Nhóm suất chiếu theo ngày, sắp xếp tăng dần
  const showtimesByDate = useMemo(() => {
    const groups = new Map();
    [...showtimes]
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
      .forEach((showtime) => {
        const date = new Date(showtime.startTime);
        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        if (!groups.has(key)) groups.set(key, { key, date, showtimes: [] });
        groups.get(key).showtimes.push(showtime);
      });
    return [...groups.values()];
  }, [showtimes]);

  if (movieState.loading || movieState.error || !movie) {
    return (
      <section className="page-container section-block">
        <AsyncContent
          loading={movieState.loading}
          error={movieState.error}
          onRetry={movieState.refetch}
          isEmpty={!movie}
          empty={<EmptyState title="Không tìm thấy phim" description="Phim có thể đã bị gỡ khỏi hệ thống." />}
        />
        {!movieState.loading && (
          <Link className="button button--primary" to="/">Về trang chủ</Link>
        )}
      </section>
    );
  }

  const heroBackground = movie.posterUrl ? `url(${JSON.stringify(movie.posterUrl)})` : FALLBACK_BACKGROUND;
  const description = movie.description
    || "Một hành trình điện ảnh đầy cảm xúc, dành cho khán giả yêu thích trải nghiệm chiếu phim trên màn ảnh lớn.";
  const meta = [(movie.genre || []).join(", "), movie.duration ? `${movie.duration} phút` : ""].filter(Boolean).join(" · ");

  return (
    <div className="movie-detail">
      <section className="movie-hero" style={{ "--hero-bg": heroBackground }}>
        <div className="page-container movie-hero__inner">
          <Link className="back-link" to="/"><ArrowLeft className="icon" size={16} /> Quay lại danh sách</Link>
          <div className="movie-detail__layout">
            <aside className="movie-detail__poster">
              {movie.posterUrl
                ? <img src={movie.posterUrl} alt={`Poster phim ${movie.title}`} />
                : <div className="poster-placeholder"><span>{movie.title}</span></div>}
            </aside>

            <div className="movie-detail__content">
              <div className="movie-detail__title">
                <h1>{movie.title}</h1>
                <span className="movie-badge">{STATUS_LABEL[movie.status] ?? movie.status}</span>
              </div>

              <div className="movie-detail__info">
                {meta && <p>{meta}</p>}
                {movie.releaseDate && <p>Khởi chiếu: {formatFullDate(movie.releaseDate)}</p>}
              </div>

              <p className={`movie-detail__description${expanded ? " is-expanded" : ""}`}>{description}</p>

              <div className="movie-detail__actions">
                {description.length > 220 && (
                  <button type="button" className="link-button" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
                    {expanded ? "Thu gọn" : <>Chi tiết nội dung <ArrowRight className="icon" size={16} /></>}
                  </button>
                )}
                {movie.youtubeId && (
                  <button type="button" className="trailer-button" onClick={() => setTrailerOpen(true)}>
                    <Play className="icon" size={16} fill="currentColor" aria-hidden="true" /> Xem trailer
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-container movie-showtimes" aria-labelledby="showtimes-title">
        <div className="section-title">
          <h2 id="showtimes-title">Suất chiếu</h2>
        </div>
        <AsyncContent
          loading={showtimeState.loading}
          error={showtimeState.error}
          onRetry={showtimeState.refetch}
          isEmpty={showtimesByDate.length === 0}
          empty={<div className="inline-hint">Chưa có suất chiếu. Hãy quay lại sau</div>}
        >
          <div className="movie-showtimes__list">
            {showtimesByDate.map((group) => (
              <div className="showtime-group" key={group.key}>
                <strong>{formatDate(group.date)}</strong>
                <div className="showtime-chips">
                  {group.showtimes.map((showtime) => (
                    <button
                      className="showtime-chip"
                      type="button"
                      key={showtime._id}
                      onClick={() => navigate(`/showtimes/${showtime._id}/seats`)}
                    >
                      {formatTime(showtime.startTime)}
                      {showtime.roomId?.name && (
                        <small className="block text-[11px] font-normal opacity-70">{showtime.roomId.name}</small>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </AsyncContent>
      </section>

      {trailerOpen && (
        <Modal title={`Trailer: ${movie.title}`} wide onClose={() => setTrailerOpen(false)}>
          <div className="movie-trailer">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(movie.youtubeId)}?autoplay=1`}
              title={`Trailer ${movie.title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </Modal>
      )}
    </div>
  );
};

export default MovieDetailPage;