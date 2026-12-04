import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Play, Ticket } from "lucide-react";
import { useFetch } from "../hooks/useFetch";
import { movieService } from "../services";

const MAX_SLIDES = 6;
const INTERVAL = 5000;

// Băng chuyền poster phim ở đầu trang chủ: tự chạy, rê chuột thì dừng
const HeroCarousel = () => {
  const { data } = useFetch(
    (config) => movieService.getMovies({ status: "nowShowing", page: 1, limit: 12 }, config),
    []
  );
  const slides = (data?.movies ?? []).filter((m) => m.posterUrl).slice(0, MAX_SLIDES);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  const go = useCallback((next) => setIndex((i) => (count ? (i + next + count) % count : 0)), [count]);

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const timer = setInterval(() => go(1), INTERVAL);
    return () => clearInterval(timer);
  }, [count, paused, go]);

  if (count === 0) return null;

  return (
    <section
      className="hero-slider"
      aria-roledescription="carousel"
      aria-label="Phim nổi bật"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((movie, i) => (
        <article key={movie._id} className={`hero-slide${i === index ? " is-active" : ""}`} aria-hidden={i !== index}>
          <div className="hero-slide__bg" style={{ backgroundImage: `url(${movie.posterUrl})` }} />
          <div className="hero-slide__shade" />
          <div className="hero-slide__body">
            <div className="hero-slide__text">
              <span className="eyebrow">Đang chiếu</span>
              <h2>{movie.title}</h2>
              <p className="hero-slide__meta">
                {[movie.genre?.join(", "), movie.duration ? `${movie.duration} phút` : ""].filter(Boolean).join(" · ")}
              </p>
              {movie.description && <p className="hero-slide__desc">{movie.description}</p>}
              <div className="hero-slide__actions">
                <Link className="button button--primary" to={`/movies/${movie._id}`} tabIndex={i === index ? 0 : -1}>
                  <Ticket className="icon" size={16} /> Đặt vé ngay
                </Link>
                {movie.youtubeId && (
                  <a
                    className="hero-slide__trailer"
                    href={`https://www.youtube.com/watch?v=${movie.youtubeId}`}
                    target="_blank"
                    rel="noreferrer"
                    tabIndex={i === index ? 0 : -1}
                  >
                    <Play className="icon" size={16} /> Trailer
                  </a>
                )}
              </div>
            </div>
            <img className="hero-slide__poster" src={movie.posterUrl} alt={`Poster ${movie.title}`} />
          </div>
        </article>
      ))}

      {count > 1 && (
        <>
          <button type="button" className="hero-slider__nav hero-slider__nav--prev" aria-label="Phim trước" onClick={() => go(-1)}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" className="hero-slider__nav hero-slider__nav--next" aria-label="Phim sau" onClick={() => go(1)}>
            <ChevronRight size={22} />
          </button>
          <div className="hero-slider__dots">
            {slides.map((movie, i) => (
              <button
                key={movie._id}
                type="button"
                className={i === index ? "is-active" : ""}
                aria-label={`Xem ${movie.title}`}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default HeroCarousel;