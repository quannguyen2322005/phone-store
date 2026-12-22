const mongoose = require("mongoose");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const ImageAsset = require("../models/ImageAsset");
const Payment = require("../models/Payment");
const AuditLog = require("../models/AuditLog");
const OrderEvent = require("../models/OrderEvent");
const StockMovement = require("../models/StockMovement");
const Brand = require("../models/Brand");
const Category = require("../models/Category");
const Address = require("../models/Address");
const Review = require("../models/Review");
const { generateOrderCode } = require("../services/orderService");

const MODELS = [
  User,
  Product,
  Order,
  ImageAsset,
  Payment,
  AuditLog,
  OrderEvent,
  StockMovement,
  Brand,
  Category,
  Address,
  Review,
];
const LEGACY_COMPLETED = {
  status: "completed",
  $or: [{ completedAt: { $exists: false } }, { completedAt: null }],
};
const NAME_COLLATION = { locale: "vi", strength: 2 };
const MISSING_CODE = { $or: [{ code: { $exists: false } }, { code: null }, { code: "" }] };

// Che bớt email khi in báo cáo: "admin@shop.vn" → "ad•••@shop.vn".
const maskEmail = (email = "") =>
  email.replace(/^(.{0,2})[^@]*(@.*)?$/, (match, head, domain = "") => `${head}•••${domain}`);

async function findStaleAdmins(adminEmail) {
  const email = adminEmail?.trim().toLowerCase();
  const admins = await User.find({ role: "admin" }).select("email createdAt").lean();
  if (!email || !admins.some((admin) => admin.email === email)) {
    return {
      admins: [],
      skipped:
        "ADMIN_EMAIL chưa cấu hình hoặc chưa có tài khoản Admin tương ứng; không gỡ quyền để tránh mất quyền quản trị.",
    };
  }
  return { admins: admins.filter((admin) => admin.email !== email), skipped: "" };
}

async function findInvalidProducts() {
  const invalid = [];
  for (const doc of await Product.find().lean()) {
    const error = Product.hydrate(doc).validateSync();
    if (error) invalid.push({ name: doc.name, message: Object.values(error.errors)[0]?.message || error.message });
  }
  return invalid;
}

async function findDuplicateNames() {
  const groups = await Product.aggregate([{ $group: { _id: "$name", count: { $sum: 1 } } }]).collation(NAME_COLLATION);
  return groups.filter((group) => group.count > 1).map((group) => group._id);
}

async function backfillOrderCode(orderId) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await Order.updateOne({ _id: orderId, ...MISSING_CODE }, { $set: { code: generateOrderCode() } });
      return result.modifiedCount === 1;
    } catch (error) {
      if (error.code !== 11000 || attempt === 4) throw error;
    }
  }
  return false;
}

/**
 * Kiểm tra và (khi apply = true) sửa dữ liệu/index cho khớp schema hiện tại. Chạy lại nhiều lần vẫn an toàn.
 * - Gỡ quyền Admin của tài khoản không trùng ADMIN_EMAIL (chuyển thành customer, không xóa).
 * - Cấp mã đơn cho đơn cũ chưa có mã (tra cứu bằng mã cũ vẫn hoạt động).
 * - Đồng bộ index: tạo index còn thiếu, bỏ index không còn khai báo trong schema.
 */
// Đơn đã trả trước khi có sổ thanh toán: chưa có dòng Payment nào.
async function findPaidWithoutLedger() {
  return Order.aggregate([
    { $match: { paymentStatus: "paid" } },
    { $lookup: { from: Payment.collection.name, localField: "_id", foreignField: "order", as: "ledger" } },
    { $match: { ledger: { $size: 0 } } },
    { $project: { total: 1, paymentMethod: 1 } },
  ]);
}

async function runMaintenance({ apply = false, adminEmail } = {}) {
  const stale = await findStaleAdmins(adminEmail);
  const ordersWithoutCode = await Order.find(MISSING_CODE).select("_id").lean();
  const legacyCompletedCount = await Order.countDocuments(LEGACY_COMPLETED);
  const paidWithoutLedger = await findPaidWithoutLedger();
  const invalidProducts = await findInvalidProducts();
  const duplicateNames = await findDuplicateNames();
  const indexChanges = {};
  for (const model of MODELS) {
    const { toCreate, toDrop } = await model.diffIndexes();
    if (toCreate.length || toDrop.length) {
      indexChanges[model.collection.collectionName] = {
        toCreate: toCreate.map((index) => JSON.stringify(index.key ?? index)),
        toDrop,
      };
    }
  }

  const report = {
    database: mongoose.connection.name,
    apply,
    staleAdmins: stale.admins.map((admin) => ({
      email: maskEmail(admin.email),
      createdAt: admin.createdAt?.toISOString?.().slice(0, 10) || "",
    })),
    staleAdminsSkipped: stale.skipped,
    ordersWithoutCode: ordersWithoutCode.length,
    legacyCompletedOrders: legacyCompletedCount,
    paidOrdersWithoutLedger: paidWithoutLedger.length,
    invalidProducts,
    duplicateNames,
    indexChanges,
    applied: null,
  };
  if (!apply) return report;

  if (invalidProducts.length || duplicateNames.length) {
    throw new Error("Chưa áp dụng: còn sản phẩm vi phạm giới hạn mới hoặc trùng tên. Hãy sửa các sản phẩm đó trước.");
  }
  const demoted = stale.admins.length
    ? (await User.updateMany({ _id: { $in: stale.admins.map((admin) => admin._id) } }, { $set: { role: "customer" } }))
        .modifiedCount
    : 0;
  let codesAssigned = 0;
  for (const order of ordersWithoutCode) if (await backfillOrderCode(order._id)) codesAssigned += 1;
  // Đơn hoàn thành cũ: mốc hoàn thành lấy từ updatedAt (gần đúng nhất có sẵn).
  const completedAtBackfilled = (await Order.updateMany(LEGACY_COMPLETED, [{ $set: { completedAt: "$updatedAt" } }]))
    .modifiedCount;
  // Đơn đã trả cũ: ghi một dòng sổ thanh toán bằng toàn bộ tiền đơn để sổ khớp với trạng thái.
  if (paidWithoutLedger.length) {
    await Payment.insertMany(
      paidWithoutLedger.map((order) => ({
        order: order._id,
        kind: "payment",
        amount: order.total,
        method: order.paymentMethod,
        reference: "Dữ liệu trước khi có sổ thanh toán",
      })),
    );
  }
  for (const model of MODELS) await model.syncIndexes();
  report.applied = {
    demoted,
    codesAssigned,
    completedAtBackfilled,
    paymentsBackfilled: paidWithoutLedger.length,
    indexesSynced: true,
  };
  return report;
}

module.exports = { runMaintenance, maskEmail };
