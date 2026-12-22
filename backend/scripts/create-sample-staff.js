// Tạo tài khoản nhân viên mẫu trong database đang cấu hình ở MONGODB_URI (dùng cho môi trường thử nghiệm local).
// Chạy lại không ghi đè tài khoản đã có.
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const connectDatabase = require("../src/config/db");
const User = require("../src/models/User");
const { logAudit } = require("../src/services/auditService");

const SAMPLE_STAFF = [
  { name: "Nhân viên mẫu 1", email: "nhanvien1@example.test" },
  { name: "Nhân viên mẫu 2", email: "nhanvien2@example.test" },
];

function randomPassword() {
  return crypto.randomBytes(9).toString("base64url") + "A1";
}

async function main() {
  await connectDatabase();
  for (const sample of SAMPLE_STAFF) {
    const existing = await User.findOne({ email: sample.email }).lean();
    if (existing) {
      console.info(`Đã có tài khoản ${sample.email} (quyền: ${existing.role}), bỏ qua.`);
      continue;
    }
    const password = randomPassword();
    const user = await User.create({ ...sample, password, role: "staff" });
    await logAudit({
      actor: null,
      action: "user.create_sample_staff",
      targetType: "user",
      targetId: user._id,
      details: { email: user.email },
    });
    console.info(`Đã tạo nhân viên ${sample.email} | mật khẩu: ${password}`);
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
