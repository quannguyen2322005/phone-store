const Brand = require("../models/Brand");
const Category = require("../models/Category");
const { httpError } = require("../utils/httpError");
const { logAudit } = require("./auditService");

// Dữ liệu gốc khi khởi tạo; chạy lại không ghi đè chỉnh sửa của Admin (chỉ thêm nếu còn thiếu).
const BRAND_SEED = [
  { code: "APPLE", label: "Apple / iPhone" },
  { code: "SAMSUNG", label: "Samsung" },
  { code: "XIAOMI", label: "Xiaomi" },
  { code: "OPPO", label: "OPPO" },
  { code: "ONEPLUS", label: "OnePlus" },
  { code: "VIVO", label: "vivo" },
  { code: "GOOGLE", label: "Google Pixel" },
];
const CATEGORY_SEED = ["Smartphone"];

async function ensureReferenceData() {
  for (const brand of BRAND_SEED) {
    await Brand.updateOne(
      { code: brand.code },
      { $setOnInsert: { label: brand.label, active: true } },
      { upsert: true },
    );
  }
  for (const name of CATEGORY_SEED) {
    await Category.updateOne({ name }, { $setOnInsert: { active: true } }, { upsert: true });
  }
}

async function assertBrandExists(code) {
  if (!(await Brand.exists({ code: String(code).toUpperCase(), active: true }))) {
    throw httpError(400, "Hãng sản phẩm không tồn tại hoặc đã ngừng bán.");
  }
}

async function assertCategoryExists(name) {
  if (!(await Category.exists({ name: String(name).trim(), active: true }))) {
    throw httpError(400, "Danh mục sản phẩm không tồn tại.");
  }
}

async function listBrands() {
  // Giữ thứ tự tạo (thứ tự seed: Apple, Samsung, ...) để menu và bộ lọc không đổi vị trí.
  const brands = await Brand.find({ active: true }).sort({ createdAt: 1 }).lean();
  return brands.map(({ code, label }) => ({ code, label }));
}

async function listCategories() {
  const categories = await Category.find({ active: true }).sort({ name: 1 }).lean();
  return categories.map(({ name }) => ({ name }));
}

async function createBrand({ code, label }, actor) {
  const normalizedCode = typeof code === "string" ? code.trim().toUpperCase() : "";
  const normalizedLabel = typeof label === "string" ? label.trim() : "";
  if (!normalizedCode || !normalizedLabel) throw httpError(400, "Vui lòng nhập mã và tên hãng.");
  try {
    const brand = await Brand.create({ code: normalizedCode, label: normalizedLabel });
    await logAudit({
      actor,
      action: "brand.create",
      targetType: "brand",
      targetId: brand.code,
      details: { label: brand.label },
    });
    return { brand: { code: brand.code, label: brand.label } };
  } catch (error) {
    if (error?.code === 11000) throw httpError(409, "Mã hãng này đã tồn tại.");
    throw error;
  }
}

async function createCategory(name, actor) {
  const normalized = typeof name === "string" ? name.trim() : "";
  if (!normalized) throw httpError(400, "Vui lòng nhập tên danh mục.");
  try {
    const category = await Category.create({ name: normalized });
    await logAudit({ actor, action: "category.create", targetType: "category", targetId: category.name });
    return { category: { name: category.name } };
  } catch (error) {
    if (error?.code === 11000) throw httpError(409, "Danh mục này đã tồn tại.");
    throw error;
  }
}

module.exports = {
  ensureReferenceData,
  assertBrandExists,
  assertCategoryExists,
  listBrands,
  listCategories,
  createBrand,
  createCategory,
};
