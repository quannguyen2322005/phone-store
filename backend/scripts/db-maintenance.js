// Bảo trì database theo schema hiện tại. Mặc định chỉ báo cáo; thêm --apply để ghi thay đổi.
//   npm run db:maintain
//   npm run db:maintain -- --apply
require("dotenv").config();
const mongoose = require("mongoose");
// Không để Mongoose tự tạo index khi kết nối: chế độ chạy thử phải chỉ đọc; index được đồng bộ ở bước --apply.
mongoose.set("autoIndex", false);
const connectDatabase = require("../src/config/db");
const env = require("../src/config/env");
const { runMaintenance } = require("../src/maintenance/dbMaintenance");

async function main() {
  const apply = process.argv.includes("--apply");
  await connectDatabase();
  const { host } = mongoose.connection;
  console.info(
    `Database: ${mongoose.connection.name} @ ${host} — ${apply ? "ÁP DỤNG thay đổi" : "chạy thử (không ghi)"}`,
  );
  const report = await runMaintenance({ apply, adminEmail: env.adminEmail });

  console.info(
    "\nAdmin không trùng ADMIN_EMAIL:",
    report.staleAdminsSkipped || report.staleAdmins.length || "không có",
  );
  report.staleAdmins.forEach((admin) => console.info(`  - ${admin.email} (tạo ${admin.createdAt})`));
  console.info("Đơn chưa có mã:", report.ordersWithoutCode);
  console.info("Sản phẩm vi phạm giới hạn:", report.invalidProducts.length ? report.invalidProducts : "không có");
  console.info(
    "Tên sản phẩm trùng (không phân biệt hoa thường):",
    report.duplicateNames.length ? report.duplicateNames : "không có",
  );
  console.info("Index cần đồng bộ:", Object.keys(report.indexChanges).length ? report.indexChanges : "không có");
  if (report.applied) console.info("\nĐã áp dụng:", report.applied);
  else console.info("\nChưa ghi gì. Chạy lại với --apply để áp dụng.");
}

main()
  .catch((error) => {
    console.error("Bảo trì thất bại:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
