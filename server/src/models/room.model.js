import mongoose from "mongoose";

const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  rows: { type: Number, required: true, min: 1, max: 30, validate: Number.isInteger },
  seatsPerRow: { type: Number, required: true, min: 1, max: 30, validate: Number.isInteger },
  vipRows: {
    type: [Number],
    default: [],
    validate: {
      validator(rows) {
        const rowCount = this.rows
          ?? (typeof this.get === "function" ? this.get("rows") : undefined);
        return rows.every((row) => (
          Number.isInteger(row)
          && row >= 1
          && row <= (Number.isInteger(rowCount) ? rowCount : 30)
        ));
      },
      message: "Hàng VIP phải thuộc phạm vi số hàng của phòng",
    },
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

roomSchema.index({ name: 1 }, { unique: true });

export default mongoose.models.Room || mongoose.model("Room", roomSchema);
