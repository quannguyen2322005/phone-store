const mongoose = require("mongoose");

// Nhật ký thao tác cấu hình của Admin/nhân viên: sản phẩm, hãng, danh mục, phân quyền.
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorEmail: { type: String, default: "", maxlength: 254 },
    action: { type: String, required: true, maxlength: 60 },
    targetType: { type: String, required: true, maxlength: 40 },
    targetId: { type: String, default: "", maxlength: 60 },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
