import { Link } from "react-router-dom";

const MovieCard = ({ movie }) => {
  const { _id, title, genre = [], duration, posterUrl, status } = movie;
  const info = [genre.join(", "), duration ? `${duration} phút` : ""].filter(Boolean).join(" · ");
  const initials = title
    ?.split(" ")
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <Link to={`/movies/${_id}`} className="movie-card">
      <div className="movie-card__poster">
        {status === "nowShowing" && <span className="movie-card__hot">HOT</span>}
        {posterUrl ? (
          <img src={posterUrl} alt={`Poster phim ${title}`} loading="lazy" />
        ) : (
          <div className="poster-placeholder" role="img" aria-label={`Chưa có poster phim ${title}`}>
            <span className="poster-placeholder__initials">{initials || "RC"}</span>
          </div>
        )}
        {status === "comingSoon" && <span className="movie-card__status">Sắp chiếu</span>}
      </div>

      <div className="movie-card__content">
        {info && <p className="movie-card__genre">{info}</p>}
        <h3 className="movie-card__title">{title}</h3>
      </div>
    </Link>
  );
};

export default MovieCard;