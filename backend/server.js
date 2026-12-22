const app = require("./src/app");
const env = require("./src/config/env");
const connectDatabase = require("./src/config/db");
const User = require("./src/models/User");
const { ensureReferenceData } = require("./src/services/catalogService");

async function bootstrapAdmin() {
  const { adminEmail: email, adminPassword: password } = env;
  if (!email && !password) return;
  if (!email || !password || password.length < 12) {
    throw new Error("ADMIN_EMAIL và ADMIN_PASSWORD (tối thiểu 12 ký tự) phải được cấu hình cùng nhau.");
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    if (existingUser.role !== "admin") {
      existingUser.role = "admin";
      await existingUser.save();
    }
  } else {
    await User.create({ name: "Store Admin", email, password, role: "admin" });
    console.info(`Đã tạo tài khoản Admin từ ADMIN_EMAIL=${email}`);
  }
  // Đổi ADMIN_EMAIL không tự gỡ quyền tài khoản Admin cũ; nhắc chạy script bảo trì.
  const otherAdmins = await User.countDocuments({ role: "admin", email: { $ne: email } });
  if (otherAdmins) {
    console.warn(
      `Cảnh báo: còn ${otherAdmins} tài khoản Admin khác ADMIN_EMAIL. Chạy "npm run db:maintain" để xem và gỡ quyền.`,
    );
  }
}

async function start() {
  if (!env.jwtSecret || env.jwtSecret === "replace-with-a-long-random-secret") {
    throw new Error("Hãy đặt JWT_SECRET thành một chuỗi bí mật riêng trong backend/.env trước khi khởi động.");
  }
  await connectDatabase();
  await ensureReferenceData();
  await bootstrapAdmin();
  app.listen(env.port, () => console.info(`Phone Store API đang chạy trên cổng ${env.port}`));
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Không thể khởi động API:", error);
    process.exitCode = 1;
  });
}

module.exports = app;
