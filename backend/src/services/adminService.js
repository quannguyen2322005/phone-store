const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const User = require("../models/User");
const StockMovement = require("../models/StockMovement");
const { logAudit } = require("./auditService");
const { httpError } = require("../utils/httpError");

const REVENUE_TIMEZONE = "Asia/Ho_Chi_Minh";
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const REVENUE_RANGES = {
  "7d": { unit: "day", count: 7 },
  "30d": { unit: "day", count: 30 },
  "12m": { unit: "month", count: 12 },
};

async function getOverview() {
  const [revenue, newOrders, lowStock, productCount, lowStockProducts] = await Promise.all([
    Order.aggregate([{ $match: { status: "completed" } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
    Order.countDocuments({ status: "pending" }),
    Product.countDocuments({ stock: { $lte: 5 } }),
    Product.countDocuments(),
    Product.find({ stock: { $lte: 5 } })
      .sort({ stock: 1, _id: 1 })
      .limit(5)
      .select("_id name stock"),
  ]);
  return {
    revenue: revenue[0]?.total || 0,
    newOrders,
    lowStock,
    productCount,
    lowStockProducts: lowStockProducts.map(({ _id, name, stock }) => ({ id: String(_id), name, stock })),
  };
}

// Tạo danh sách nhãn (ngày YYYY-MM-DD hoặc tháng YYYY-MM) theo giờ Việt Nam, kể cả kỳ chưa có đơn.
function buildBuckets(range, now = new Date()) {
  const { unit, count } = REVENUE_RANGES[range];
  const vietnamNow = new Date(now.getTime() + VIETNAM_OFFSET_MS);
  const year = vietnamNow.getUTCFullYear();
  const month = vietnamNow.getUTCMonth();
  const day = vietnamNow.getUTCDate();
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    if (unit === "day") {
      keys.push(new Date(Date.UTC(year, month, day - i)).toISOString().slice(0, 10));
    } else {
      keys.push(new Date(Date.UTC(year, month - i, 1)).toISOString().slice(0, 7));
    }
  }
  // Mốc bắt đầu tính theo giờ Việt Nam (00:00 ngày/tháng đầu tiên), quy đổi về UTC.
  const startKey = keys[0];
  const [startYear, startMonth, startDay] =
    unit === "day" ? startKey.split("-").map(Number) : [...startKey.split("-").map(Number), 1];
  const start = new Date(Date.UTC(startYear, startMonth - 1, startDay) - VIETNAM_OFFSET_MS);
  return { unit, keys, start };
}

async function getRevenueReport(range) {
  if (!Object.hasOwn(REVENUE_RANGES, range)) throw httpError(400, "Khoảng thời gian báo cáo không hợp lệ.");
  const { unit, keys, start } = buildBuckets(range);
  const format = unit === "day" ? "%Y-%m-%d" : "%Y-%m";
  const grouped = await Order.aggregate([
    { $match: { status: "completed" } },
    { $addFields: { revenueDate: { $ifNull: ["$completedAt", "$updatedAt"] } } },
    { $match: { revenueDate: { $gte: start } } },
    {
      $group: {
        _id: { $dateToString: { format, date: "$revenueDate", timezone: REVENUE_TIMEZONE } },
        revenue: { $sum: "$total" },
        orders: { $sum: 1 },
      },
    },
  ]);
  // Doanh thu theo hãng: tổng price × quantity của từng dòng sản phẩm trong đơn hoàn thành.
  const byBrandRows = await Order.aggregate([
    { $match: { status: "completed" } },
    { $addFields: { revenueDate: { $ifNull: ["$completedAt", "$updatedAt"] } } },
    { $match: { revenueDate: { $gte: start } } },
    { $unwind: "$items" },
    {
      $lookup: {
        from: Product.collection.name,
        localField: "items.product",
        foreignField: "_id",
        as: "productDoc",
      },
    },
    { $addFields: { brand: { $ifNull: [{ $arrayElemAt: ["$productDoc.brand", 0] }, "UNKNOWN"] } } },
    {
      $group: {
        _id: "$brand",
        revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
        orders: { $addToSet: "$_id" },
      },
    },
    { $project: { _id: 1, revenue: 1, orders: { $size: "$orders" } } },
    { $sort: { revenue: -1 } },
  ]);
  const byBrand = byBrandRows.map((row) => ({
    brand: row._id === "UNKNOWN" ? "Khác" : row._id,
    revenue: row.revenue,
    orders: row.orders,
  }));

  const byKey = new Map(grouped.map((row) => [row._id, row]));
  const points = keys.map((key) => ({
    label: key,
    revenue: byKey.get(key)?.revenue || 0,
    orders: byKey.get(key)?.orders || 0,
  }));
  const totalRevenue = points.reduce((sum, point) => sum + point.revenue, 0);
  const totalOrders = points.reduce((sum, point) => sum + point.orders, 0);
  return {
    range,
    unit,
    timezone: REVENUE_TIMEZONE,
    // Đơn hoàn thành trước khi có completedAt dùng updatedAt làm mốc gần đúng.
    dateBasis: "completedAt",
    points,
    byBrand,
    totals: {
      revenue: totalRevenue,
      orders: totalOrders,
      averageOrderValue: totalOrders ? Math.round(totalRevenue / totalOrders) : 0,
    },
  };
}

// Admin cấp hoặc gỡ quyền nhân viên theo email. Không đổi quyền tài khoản Admin để tránh mất quyền quản trị.
async function setStaffRole(email, role, actor) {
  if (!["staff", "customer"].includes(role)) throw httpError(400, "Vai trò chỉ có thể là nhân viên hoặc khách hàng.");
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail) throw httpError(400, "Vui lòng nhập email tài khoản.");
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) throw httpError(404, "Không tìm thấy tài khoản với email này.");
  if (user.role === "admin") throw httpError(409, "Không thể đổi quyền của tài khoản Admin tại đây.");
  const previousRole = user.role;
  user.role = role;
  await user.save();
  await logAudit({
    actor,
    action: "user.role",
    targetType: "user",
    targetId: user._id,
    details: { email: user.email, from: previousRole, to: role },
  });
  return { user: { id: String(user._id), name: user.name, email: user.email, role: user.role } };
}

async function listStaff() {
  const staff = await User.find({ role: "staff" }).select("name email createdAt").sort({ createdAt: 1 }).lean();
  return {
    staff: staff.map((user) => ({ id: String(user._id), name: user.name, email: user.email, createdAt: user.createdAt })),
  };
}

async function listStockMovements(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 30));
  const filter = {};
  if (query.product !== undefined) {
    if (!mongoose.isValidObjectId(query.product)) throw httpError(400, "Mã sản phẩm không hợp lệ.");
    filter.product = query.product;
  }
  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("product", "name")
      .lean(),
    StockMovement.countDocuments(filter),
  ]);
  return { movements, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

module.exports = { getOverview, getRevenueReport, setStaffRole, listStockMovements, listStaff };
