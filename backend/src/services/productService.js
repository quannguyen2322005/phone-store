const mongoose = require("mongoose");
const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");
const { assertBrandExists, assertCategoryExists } = require("./catalogService");
const { logAudit } = require("./auditService");
const Order = require("../models/Order");
const { getSampleProducts } = require("./sampleProducts");
const { httpError } = require("../utils/httpError");
const { deleteUnusedImages } = require("./imageService");

const EDITABLE_FIELDS = ["name", "brand", "category", "variants", "specs", "images", "description", "featured"];
const LEGACY_SAMPLE_IMAGES = [
  "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1605236453806-6ff36851218e?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=85",
];

const productImageUrls = (product) =>
  [...(product.images || []), ...(product.variants || []).map((variant) => variant.image)].filter(Boolean);

function pickEditable(body = {}) {
  return Object.fromEntries(
    EDITABLE_FIELDS.filter((key) => Object.prototype.hasOwnProperty.call(body, key)).map((key) => [key, body[key]]),
  );
}

async function listProducts(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  const filter = {};
  if (query.brand) {
    const brands = String(query.brand)
      .split(",")
      .map((brand) => brand.trim().toUpperCase())
      .filter(Boolean);
    if (brands.length) filter.brand = brands.length === 1 ? brands[0] : { $in: brands };
  }
  if (query.minPrice || query.maxPrice) {
    filter.salePrice = {};
    if (Number.isFinite(Number(query.minPrice))) filter.salePrice.$gte = Number(query.minPrice);
    if (Number.isFinite(Number(query.maxPrice))) filter.salePrice.$lte = Number(query.maxPrice);
  }
  if (query.ram) {
    const rams = String(query.ram)
      .split(",")
      .map((ram) => ram.trim())
      .filter(Boolean);
    const expressions = rams.map((ram) => new RegExp(`^${ram.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"));
    if (expressions.length) filter["specs.ram"] = expressions.length === 1 ? expressions[0] : { $in: expressions };
  }
  if (query.storage) {
    const storage = String(query.storage)
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    if (storage.length) filter["variants.storage"] = storage.length === 1 ? storage[0] : { $in: storage };
  }
  if (query.search !== undefined && typeof query.search !== "string") {
    throw httpError(400, "Từ khóa tìm kiếm không hợp lệ.");
  }
  const search = query.search?.trim();
  if (search?.length > 100) throw httpError(400, "Từ khóa tìm kiếm tối đa 100 ký tự.");
  if (search) filter.$text = { $search: search };

  const allowedSort = {
    price_asc: { salePrice: 1, _id: 1 },
    price_desc: { salePrice: -1, _id: 1 },
    newest: { createdAt: -1, _id: 1 },
  };
  const sort = allowedSort[query.sort] || { featured: -1, createdAt: -1, _id: 1 };
  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return { products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function checkCart(items) {
  if (!Array.isArray(items) || items.length > 30) {
    throw httpError(400, "Danh sách sản phẩm trong giỏ không hợp lệ (tối đa 30 sản phẩm).");
  }
  const hasInvalidItem = items.some(
    (item) =>
      !item ||
      typeof item !== "object" ||
      typeof item.productId !== "string" ||
      !mongoose.isObjectIdOrHexString(item.productId) ||
      typeof item.variantId !== "string" ||
      !mongoose.isObjectIdOrHexString(item.variantId),
  );
  if (hasInvalidItem) throw httpError(400, "Mã sản phẩm hoặc phiên bản không hợp lệ.");

  const products = await Product.find({ _id: { $in: items.map((item) => item.productId) } }).select(
    "_id name images variants._id variants.price variants.stock variants.image",
  );
  const productsById = new Map(products.map((product) => [product._id.toString().toLowerCase(), product]));
  return {
    items: items.map(({ productId, variantId }) => {
      const product = productsById.get(productId.toLowerCase());
      const variant = product?.variants.find((item) => item._id.toString().toLowerCase() === variantId.toLowerCase());
      if (!variant) return { productId, variantId, exists: false };
      return {
        productId,
        variantId,
        exists: true,
        price: variant.price,
        stock: variant.stock,
        name: product.name,
        image: variant.image || product.images?.[0] || "",
      };
    }),
  };
}

async function seedProducts() {
  const samples = getSampleProducts();
  const result = await Product.bulkWrite(
    samples.map((sample) => ({
      updateOne: { filter: { name: sample.name }, update: { $setOnInsert: sample }, upsert: true },
    })),
  );
  const imageUpdates = await Product.bulkWrite(
    samples.map((sample) => ({
      updateOne: {
        // Sửa ảnh mẫu cũ: link Unsplash chung hoặc đường dẫn /images/products/*.webp không tồn tại.
        filter: {
          name: sample.name,
          images: { $in: [...LEGACY_SAMPLE_IMAGES, sample.images[0].replace("/products-optimized/", "/products/")] },
        },
        update: { $set: { images: sample.images } },
      },
    })),
  );
  const count = result.upsertedCount || 0;
  const updatedImages = imageUpdates.modifiedCount || 0;
  return {
    message:
      count || updatedImages
        ? `Đã thêm ${count} sản phẩm mẫu và cập nhật ảnh riêng cho ${updatedImages} sản phẩm.`
        : "Danh mục mẫu đã đầy đủ và ảnh riêng đã được cập nhật.",
    count,
    updatedImages,
    totalSamples: samples.length,
  };
}

async function getProduct(id) {
  const product = await Product.findById(id);
  if (!product) throw httpError(404, "Không tìm thấy sản phẩm.");
  return { product };
}

const isDuplicateName = (error) => error?.code === 11000 && (error.keyPattern?.name || error.keyValue?.name);

// Hãng và danh mục phải tồn tại trong danh mục quản lý; chỉ kiểm tra những trường được gửi lên.
async function assertReferenceFields(body) {
  if (body?.brand !== undefined) await assertBrandExists(body.brand);
  if (body?.category !== undefined) await assertCategoryExists(body.category);
}

async function createProduct(body, actor) {
  await assertReferenceFields(body);
  try {
    const product = await Product.create(pickEditable(body));
    await logAudit({
      actor,
      action: "product.create",
      targetType: "product",
      targetId: product._id,
      details: { name: product.name, brand: product.brand },
    });
    return { product };
  } catch (error) {
    if (isDuplicateName(error)) throw httpError(409, "Tên điện thoại này đã có trong cửa hàng.");
    throw error;
  }
}

async function updateProduct(id, body, actor) {
  await assertReferenceFields(body);
  const product = await Product.findById(id);
  if (!product) throw httpError(404, "Không tìm thấy sản phẩm.");
  // Đơn hàng tham chiếu phiên bản theo _id; không cho xóa phiên bản đã có trong đơn (sẽ hỏng hoàn kho).
  if (Array.isArray(body?.variants)) {
    const keptIds = new Set(body.variants.filter((variant) => variant?._id).map((variant) => String(variant._id)));
    const removedIds = product.variants
      .map((variant) => variant._id)
      .filter((variantId) => !keptIds.has(String(variantId)));
    if (removedIds.length && (await Order.exists({ "items.variantId": { $in: removedIds } }))) {
      throw httpError(409, "Không thể xóa phiên bản đã có trong đơn hàng. Hãy giữ nguyên phiên bản đó (gửi kèm _id).");
    }
  }
  const previousImages = productImageUrls(product);
  const previousStock = new Map(product.variants.map((variant) => [String(variant._id), variant.stock]));
  Object.assign(product, pickEditable(body));
  try {
    await product.save();
  } catch (error) {
    if (isDuplicateName(error)) throw httpError(409, "Tên điện thoại này đã có trong cửa hàng.");
    throw error;
  }
  // Mọi thay đổi tồn kho của phiên bản do Admin sửa đều vào sổ kho.
  const adjustments = product.variants
    .filter(
      (variant) => previousStock.has(String(variant._id)) && previousStock.get(String(variant._id)) !== variant.stock,
    )
    .map((variant) => ({
      product: product._id,
      variantId: variant._id,
      change: variant.stock - previousStock.get(String(variant._id)),
      reason: "adjust",
      actor: actor?.id || null,
    }));
  if (adjustments.length) await StockMovement.insertMany(adjustments);
  await logAudit({
    actor,
    action: "product.update",
    targetType: "product",
    targetId: product._id,
    details: { name: product.name, fields: Object.keys(pickEditable(body)) },
  });
  const currentImages = new Set(productImageUrls(product));
  await deleteUnusedImages(previousImages.filter((url) => !currentImages.has(url)));
  return { product };
}

async function deleteProduct(id, actor) {
  const openOrder = await Order.exists({ status: { $in: ["pending", "shipping"] }, "items.product": id });
  if (openOrder) throw httpError(409, "Không thể xóa sản phẩm đang nằm trong đơn hàng chưa hoàn tất.");
  const product = await Product.findByIdAndDelete(id);
  if (!product) throw httpError(404, "Không tìm thấy sản phẩm.");
  await deleteUnusedImages(productImageUrls(product));
  await logAudit({
    actor,
    action: "product.delete",
    targetType: "product",
    targetId: id,
    details: { name: product.name },
  });
  return { message: "Đã xóa sản phẩm." };
}

module.exports = { listProducts, checkCart, seedProducts, getProduct, createProduct, updateProduct, deleteProduct };
