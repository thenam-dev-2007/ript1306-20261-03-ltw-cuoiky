import mongoose from "mongoose";
import Showtime from "../models/showtime.model.js";

const allowedFields = {
  movies: ["title", "genre", "genres", "description", "duration", "releaseDate", "posterUrl", "youtubeId", "status", "isActive"],
  rooms: ["name", "rows", "seatsPerRow", "vipRows", "isActive"],
};

const parsePagination = (query) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
    const error = new Error("page và limit phải là số nguyên dương");
    error.status = 400;
    throw error;
  }
  return { page, limit: Math.min(limit, 100) };
};

const pickFields = (body, fields) => Object.fromEntries(
  fields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]),
);

const requestBody = (body) => (
  body && typeof body === "object" && !Array.isArray(body) ? body : {}
);
const validRoomVipRows = (rows, vipRows) => (
  Array.isArray(vipRows)
  && vipRows.every((row) => Number.isInteger(row) && row >= 1 && row <= rows)
);

const normalizeMoviePayload = (payload) => {
  if (!Object.hasOwn(payload, "genres")) return payload;
  if (Object.hasOwn(payload, "genre")) {
    const error = new Error("Chỉ gửi một trong hai trường genre hoặc genres");
    error.status = 400;
    throw error;
  }
  const { genres, ...otherFields } = payload;
  const values = typeof genres === "string" ? genres.split(",") : genres;
  if (!Array.isArray(values) || !values.every((genre) => typeof genre === "string")) {
    const error = new Error("genres phải là danh sách thể loại dạng chuỗi");
    error.status = 400;
    throw error;
  }
  return {
    ...otherFields,
    genre: values.map((genre) => genre.trim()).filter(Boolean),
  };
};

const parseGenres = (value) => {
  if (typeof value === "string") return value.split(",").map((genre) => genre.trim()).filter(Boolean);
  if (Array.isArray(value) && value.every((genre) => typeof genre === "string")) {
    return value.flatMap((genre) => genre.split(",")).map((genre) => genre.trim()).filter(Boolean);
  }
  return null;
};

const vietnameseDateRange = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value) return null;
  const start = new Date(`${value}T00:00:00+07:00`);
  const end = new Date(`${value}T23:59:59.999+07:00`);
  return { $gte: start, $lte: end };
};

const createCatalogController = (Model, type, searchableFields) => {
  const fields = allowedFields[type];
  const collectionKey = type;

  const list = async (req, res) => {
    const { page, limit } = parsePagination(req.query);
    const filter = {};
    if (req.user?.role !== "admin") {
      filter.isActive = true;
    } else if (req.query.isActive === "true" || req.query.isActive === "false") {
      filter.isActive = req.query.isActive === "true";
    }

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const term = req.query.search.trim().slice(0, 100);
      filter.$or = searchableFields.map((field) => ({
        [field]: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
      }));
    }
    if (type === "movies") {
      if (req.query.genre !== undefined) {
        const genres = parseGenres(req.query.genre);
        if (!genres || !genres.length) {
          return res.status(400).json({ message: "genre phải chứa ít nhất một thể loại hợp lệ" });
        }
        filter.genre = { $in: genres };
      }
      if (req.query.status !== undefined && !["comingSoon", "nowShowing", "ended"].includes(req.query.status)) {
        return res.status(400).json({ message: "status không hợp lệ" });
      }
      if (req.query.status) {
        filter.status = req.query.status;
      }
      if (req.query.date !== undefined) {
        const dateRange = vietnameseDateRange(req.query.date);
        if (!dateRange) return res.status(400).json({ message: "date phải có định dạng YYYY-MM-DD hợp lệ" });
        // bỏ các suất đã qua giờ.
        const movieIds = await Showtime.distinct("movieId", {
          status: "scheduled",
          startTime: { $gte: new Date(Math.max(dateRange.$gte.getTime(), Date.now())), $lte: dateRange.$lte },
        });
        filter._id = { $in: movieIds };
      }
    }

    const [items, total] = await Promise.all([
      Model.find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Model.countDocuments(filter),
    ]);
    return res.status(200).json({
      [collectionKey]: items,
      total,
      totalPages: Math.ceil(total / limit),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  };

  const getById = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "ID không hợp lệ" });
    }
    const filter = { _id: req.params.id };
    if (req.user?.role !== "admin") filter.isActive = true;
    const item = await Model.findOne(filter);
    if (!item) return res.status(404).json({ message: `Không tìm thấy ${type === "movies" ? "phim" : "phòng chiếu"}` });
    return res.status(200).json({ [type.slice(0, -1)]: item });
  };

  const create = async (req, res) => {
    const createFields = type === "rooms" ? fields : fields.filter((field) => field !== "isActive");
    let payload = pickFields(requestBody(req.body), createFields);
    if (type === "movies") payload = normalizeMoviePayload(payload);
    if (type === "rooms" && !validRoomVipRows(payload.rows, payload.vipRows || [])) {
      return res.status(400).json({ message: "Hàng VIP phải thuộc sơ đồ phòng" });
    }
    const item = await Model.create(payload);
    return res.status(201).json({ message: "Tạo mới thành công", [type.slice(0, -1)]: item });
  };

  const update = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "ID không hợp lệ" });
    }
    let payload = pickFields(requestBody(req.body), fields);
    if (type === "movies") payload = normalizeMoviePayload(payload);
    if (!Object.keys(payload).length) {
      return res.status(400).json({ message: "Cần cung cấp ít nhất một trường hợp lệ để cập nhật" });
    }
    if (type === "rooms") {
      const current = await Model.findById(req.params.id).select("rows vipRows");
      if (!current) return res.status(404).json({ message: "Không tìm thấy phòng chiếu" });
      const rows = payload.rows ?? current.rows;
      const vipRows = payload.vipRows ?? current.vipRows;
      if (!validRoomVipRows(rows, vipRows)) {
        return res.status(400).json({ message: "Hàng VIP phải thuộc sơ đồ phòng" });
      }
    }
    const item = await Model.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ message: `Không tìm thấy ${type === "movies" ? "phim" : "phòng chiếu"}` });
    return res.status(200).json({ message: "Cập nhật thành công", [type.slice(0, -1)]: item });
  };

  const remove = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "ID không hợp lệ" });
    }
    const item = await Model.findById(req.params.id);
    if (!item) return res.status(404).json({ message: `Không tìm thấy ${type === "movies" ? "phim" : "phòng chiếu"}` });
    const referenceField = type === "movies" ? "movieId" : "roomId";
    if (await Showtime.exists({
      [referenceField]: item._id,
      status: "scheduled",
      startTime: { $gt: new Date() },
    })) {
      return res.status(409).json({
        message: `Không thể xóa ${type === "movies" ? "phim" : "phòng chiếu"} đã có suất chiếu`,
      });
    }
    item.isActive = false;
    await item.save();
    return res.status(200).json({ message: "Đã ngừng hoạt động", [type.slice(0, -1)]: item });
  };

  return { list, getById, create, update, remove };
};

export { createCatalogController };
