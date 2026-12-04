import mongoose from "mongoose";

const movieSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  genre: {
    type: [{ type: String, trim: true }],
    required: true,
    validate: [(genres) => genres.length > 0, "Cần ít nhất một thể loại"],
  },
  description: { type: String, trim: true, default: "" },
  duration: { type: Number, required: true, min: 1, validate: Number.isInteger },
  releaseDate: { type: Date },
  posterUrl: { type: String, trim: true, maxlength: 2048 },
  youtubeId: { type: String, trim: true, maxlength: 100 },
  status: {
    type: String,
    enum: ["nowShowing", "comingSoon", "ended"],
    default: "comingSoon",
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

movieSchema.index({ title: "text", description: "text" });
movieSchema.index({ title: 1 });
movieSchema.index({ status: 1 });

export default mongoose.models.Movie || mongoose.model("Movie", movieSchema);
