const mongoose = require("mongoose");

// Danh mục hãng thay cho enum cố định; Product.brand trỏ tới code của hãng.
const brandSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      match: [/^[A-Z0-9_]{2,20}$/, "Mã hãng chỉ gồm chữ không dấu, số hoặc gạch dưới (2-20 ký tự)."],
    },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Brand", brandSchema);
