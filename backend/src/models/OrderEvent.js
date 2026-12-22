const mongoose = require("mongoose");

// Lịch sử vòng đời đơn: mỗi lần đổi trạng thái hoặc trạng thái thanh toán là một dòng.
const orderEventSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorRole: { type: String, enum: ["admin", "staff", "customer", "system"], default: "system" },
    type: { type: String, enum: ["status", "payment"], required: true },
    from: { type: String, required: true, maxlength: 20 },
    to: { type: String, required: true, maxlength: 20 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

orderEventSchema.index({ order: 1, createdAt: 1 });

module.exports = mongoose.model("OrderEvent", orderEventSchema);
