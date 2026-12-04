import mongoose from "mongoose";

const comboSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, default: "" },
  price: { type: Number, required: true, min: 0 },
  imageUrl: { type: String, trim: true, maxlength: 2048 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.models.Combo || mongoose.model("Combo", comboSchema);
