import Movie from "../models/movie.model.js";
import { createCatalogController } from "./catalog.controller.js";

const movieController = createCatalogController(Movie, "movies", ["title", "description"]);
export const { list: listMovies, getById: getMovie, create: createMovie, update: updateMovie, remove: deleteMovie } = movieController;
