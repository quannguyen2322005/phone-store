const mongoose = require("mongoose");

// Sổ thanh toán: mỗi lần ghi nhận tiền về (payment) hoặc hoàn lại (reversal) là một dòng; không sửa, không xóa.
const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    kind: { type: String, enum: ["payment", "reversal"], required: true },
    amount: {
      type: Number,
      required: true,
      validate: { validator: (value) => Number.isInteger(value) && value !== 0, message: "Số tiền không hợp lệ." },
    },
    method: { type: String, enum: ["COD", "QR"], required: true },
    reference: { type: String, trim: true, default: "", maxlength: 100 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

paymentSchema.index({ order: 1, createdAt: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
