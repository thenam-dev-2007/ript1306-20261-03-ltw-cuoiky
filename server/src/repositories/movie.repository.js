import Movie from "../models/movie.model.js";

const findActiveById = async (movieId) => {
  return Movie.findOne({ _id: movieId, isActive: true });
};

const MovieRepository = {
  findActiveById,
};

export default MovieRepository;