const mongoose = require("mongoose");

// Sổ kho: mỗi thay đổi tồn kho của một phiên bản là một dòng (âm: bán, dương: hoàn/nhập).
const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    change: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isInteger(value) && value !== 0,
        message: "Số lượng thay đổi không hợp lệ.",
      },
    },
    reason: { type: String, enum: ["sale", "cancel", "adjust"], required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

stockMovementSchema.index({ product: 1, createdAt: -1 });
stockMovementSchema.index({ order: 1 });

module.exports = mongoose.model("StockMovement", stockMovementSchema);
