import mongoose from "mongoose";

const { Schema } = mongoose;

export const calcEndTime = (startTime, durationMinutes) =>
  new Date(new Date(startTime).getTime() + durationMinutes * 60 * 1000);

const showtimeSchema = new Schema(
  {
    movieId: { type: Schema.Types.ObjectId, ref: "Movie", required: true },
    roomId: { type: Schema.Types.ObjectId, ref: "Room", required: true },
    startTime: { type: Date, required: true }, 
    endTime: { type: Date, required: true }, 
    priceNormal: { type: Number, required: true, min: 0 },
    priceVip: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["scheduled", "cancelled"], default: "scheduled" },
  },
  { timestamps: true, collection: "showtimes" }
);

showtimeSchema.pre("validate", async function () {
  const canTinhLai = this.isNew || this.isModified("startTime") || this.isModified("movieId");
  if (!canTinhLai || !this.startTime || !this.movieId) return;

  const movie = await mongoose.model("Movie").findById(this.movieId).select("duration");
  if (!movie) {
    this.invalidate("movieId", "Phim không tồn tại"); // thành ValidationError (400), không phải lỗi 500
    return;
  }
  this.endTime = calcEndTime(this.startTime, movie.duration);
});

showtimeSchema.index({ movieId: 1, startTime: 1 }); // lấy suất theo phim và ngày

showtimeSchema.index(
  { roomId: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { status: "scheduled" } }
);

export default mongoose.model("Showtime", showtimeSchema);