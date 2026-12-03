const mongoose = require("mongoose");

// Ảnh sản phẩm do Admin tải lên. Lưu trong MongoDB vì ổ đĩa của máy chủ (Render) bị xóa sau mỗi lần deploy.
const imageAssetSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["image/webp", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true, min: 1 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

// Dọn ảnh mồ côi tìm theo thời điểm tải lên.
imageAssetSchema.index({ createdAt: 1 });

module.exports = mongoose.model("ImageAsset", imageAssetSchema);
