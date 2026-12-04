import MovieCard from "./MovieCard";

const MovieGrid = ({ movies = [] }) => (
  <ul className="movie-grid">
    {movies.map((movie) => (
      // key = _id: định danh ổn định từ database để React cập nhật đúng thẻ khi danh sách đổi.
      <li key={movie._id}>
        <MovieCard movie={movie} />
      </li>
    ))}
  </ul>
);

export default MovieGrid;