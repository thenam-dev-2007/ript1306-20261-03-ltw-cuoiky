import "dotenv/config";
import mongoose from "mongoose";
import Movie from "../models/movie.model.js";

const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const API = "https://api.themoviedb.org/3";
const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry");
const UPDATE = args.has("--update");

// SỐ TRANG MUỐN LẤY (1 trang = 20 phim. Ví dụ 5 trang = 100 phim)
const TOTAL_PAGES = 5;
const REQUEST_DELAY_MS = 80;

const key = process.env.TMDB_API_KEY;
if (!key) {
  console.error("Thiếu TMDB_API_KEY trong server/.env");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isBearer = key.length > 60;
const tmdb = async (path, params = {}) => {
  const url = new URL(`${API}${path}`);
  Object.entries(params).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, v));
  if (!isBearer) url.searchParams.set("api_key", key);
  const res = await fetch(url, isBearer ? { headers: { Authorization: `Bearer ${key}` } } : undefined);
  if (!res.ok) throw new Error(`TMDB ${res.status} ${path}`);
  return res.json();
};

const pickTrailer = (videos = []) => {
  const youtube = videos.filter((v) => v.site === "YouTube");
  const trailers = youtube.filter((v) => v.type === "Trailer");
  return (trailers.find((v) => v.official) ?? trailers[0] ?? youtube[0])?.key ?? "";
};

const inferStatus = (releaseDate) => {
  if (!releaseDate) return "comingSoon";
  return new Date(releaseDate) > new Date() ? "comingSoon" : "nowShowing";
};

const fetchMovieById = async (tmdbId) => {
  const detail = await tmdb(`/movie/${tmdbId}`, {
    language: "vi-VN",
    append_to_response: "videos",
    include_video_language: "vi,en,null",
  });

  let description = detail.overview?.trim();
  if (!description) {
    const en = await tmdb(`/movie/${tmdbId}`, { language: "en-US" });
    description = en.overview?.trim() ?? "";
  }

  const releaseDate = detail.release_date ? new Date(detail.release_date) : undefined;
  return {
    title: detail.title || detail.original_title,
    genre: detail.genres?.length ? detail.genres.map((g) => g.name) : ["Khác"],
    description,
    duration: detail.runtime > 0 ? detail.runtime : 100,
    releaseDate,
    posterUrl: detail.poster_path ? `${IMAGE_BASE}${detail.poster_path}` : "",
    youtubeId: pickTrailer(detail.videos?.results),
    status: inferStatus(detail.release_date),
    isActive: true,
  };
};

const main = async () => {
  if (!DRY) {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI || process.env.DB_URI || process.env.DATABASE_URL;
    if (!uri) throw new Error("Không thấy chuỗi kết nối MongoDB trong .env");
    await mongoose.connect(uri);
  }

  const movieIds = new Set();
  for (let page = 1; page <= TOTAL_PAGES; page++) {
    console.log(`Đang lấy danh sách trang ${page}/${TOTAL_PAGES}...`);
    const data = await tmdb("/movie/popular", { language: "vi-VN", page });
    for (const item of data.results || []) {
      movieIds.add(item.id);
    }
    await sleep(REQUEST_DELAY_MS);
  }

  console.log(`Tìm thấy ${movieIds.size} phim. Bắt đầu tải chi tiết...`);

  const summary = [];
  for (const id of movieIds) {
    try {
      const data = await fetchMovieById(id);

      if (DRY) {
        summary.push({ phim: data.title, trangThai: data.status, ketQua: "xem trước" });
        await sleep(REQUEST_DELAY_MS);
        continue;
      }

      const existing = await Movie.findOne({ title: data.title });
      let result;
      if (!existing) {
        await Movie.create(data);
        result = "đã thêm";
      } else if (UPDATE) {
        existing.set(data);
        await existing.save();
        result = "đã cập nhật";
      } else {
        result = "bỏ qua (đã có)";
      }
      summary.push({ phim: data.title, trangThai: data.status, ketQua: result });
    } catch (error) {
      summary.push({ phim: `ID: ${id}`, trangThai: "-", ketQua: `LỖI: ${error.message}` });
    }
    await sleep(REQUEST_DELAY_MS);
  }

  console.table(summary);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());