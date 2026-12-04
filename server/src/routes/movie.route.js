import { Router } from "express";
import Movie from "../models/movie.model.js";
import { createMovie, deleteMovie, getMovie, listMovies, updateMovie } from "../controllers/movie.controller.js";
import { optionalAuth, requireRole, verifyToken } from "../middlewares/auth.js";

const router = Router();

router.get("/", optionalAuth, listMovies);
router.get("/genres", async (req, res, next) => {
  try {
    const genres = await Movie.distinct("genre", { isActive: true });
    res.status(200).json({ genres: genres.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi")) });
  } catch (error) {
    next(error);
  }
});
router.get("/:id", optionalAuth, getMovie);
router.post("/", verifyToken, requireRole("admin"), createMovie);
router.put("/:id", verifyToken, requireRole("admin"), updateMovie);
router.delete("/:id", verifyToken, requireRole("admin"), deleteMovie);

export default router;