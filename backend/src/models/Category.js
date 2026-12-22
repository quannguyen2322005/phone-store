const mongoose = require("mongoose");

// Danh mục sản phẩm; Product.category phải khớp một tên trong danh mục này.
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Category", categorySchema);
