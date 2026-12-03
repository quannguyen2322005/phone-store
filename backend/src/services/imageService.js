const mongoose = require("mongoose");
const ImageAsset = require("../models/ImageAsset");
const Product = require("../models/Product");
const { httpError } = require("../utils/httpError");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_URL_PATTERN = /^\/api\/images\/([a-f0-9]{24})$/i;
// Ảnh tải lên nhưng không được lưu vào sản phẩm nào quá thời gian này thì bị dọn.
const ORPHAN_IMAGE_AGE_MS = 24 * 60 * 60 * 1000;
const ORPHAN_SWEEP_LIMIT = 200;

// Nhận diện định dạng bằng chữ ký file, không tin header Content-Type do client gửi.
function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

const imageUrl = (id) => `/api/images/${id}`;

async function uploadImage(body, userId) {
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw httpError(415, "Chỉ nhận ảnh JPG, PNG hoặc WebP.");
  }
  if (body.length > MAX_IMAGE_BYTES) throw httpError(413, "Ảnh vượt quá 2MB.");
  const contentType = detectImageType(body);
  if (!contentType) throw httpError(415, "Tệp tải lên không phải ảnh JPG, PNG hoặc WebP hợp lệ.");
  const asset = await ImageAsset.create({ data: body, contentType, size: body.length, uploadedBy: userId || null });
  try {
    await deleteOrphanImages();
  } catch (error) {
    // Dọn ảnh là việc phụ; lỗi ở đây không được làm hỏng lần tải ảnh.
    console.error("Không thể dọn ảnh không dùng:", error.message);
  }
  return { url: imageUrl(asset.id), contentType, size: asset.size };
}

async function getImage(id) {
  const asset = await ImageAsset.findById(id).select("data contentType updatedAt").lean();
  if (!asset) throw httpError(404, "Không tìm thấy ảnh.");
  return { data: asset.data.buffer ? Buffer.from(asset.data.buffer) : asset.data, contentType: asset.contentType };
}

// Xóa ảnh đã tải lên khi không còn sản phẩm nào dùng tới.
async function deleteUnusedImages(urls = []) {
  const ids = [...new Set(urls.map((url) => IMAGE_URL_PATTERN.exec(url || "")?.[1]).filter(Boolean))];
  const unused = [];
  for (const id of ids) {
    if (!mongoose.isValidObjectId(id)) continue;
    const stillUsed = await Product.exists({
      $or: [{ images: imageUrl(id) }, { "variants.image": imageUrl(id) }],
    });
    if (!stillUsed) unused.push(id);
  }
  if (unused.length) await ImageAsset.deleteMany({ _id: { $in: unused } });
  return unused.length;
}

// Xóa ảnh tải lên lâu hơn ORPHAN_IMAGE_AGE_MS mà không sản phẩm nào dùng (ví dụ Admin tải rồi đóng form).
async function deleteOrphanImages(now = Date.now()) {
  const candidates = await ImageAsset.find({ createdAt: { $lt: new Date(now - ORPHAN_IMAGE_AGE_MS) } })
    .sort({ createdAt: 1 })
    .limit(ORPHAN_SWEEP_LIMIT)
    .select("_id")
    .lean();
  if (!candidates.length) return 0;
  const urls = candidates.map((asset) => imageUrl(asset._id));
  const products = await Product.find({ $or: [{ images: { $in: urls } }, { "variants.image": { $in: urls } }] })
    .select("images variants.image")
    .lean();
  const used = new Set(
    products.flatMap((product) => [
      ...(product.images || []),
      ...(product.variants || []).map((variant) => variant.image),
    ]),
  );
  const orphans = candidates.filter((asset) => !used.has(imageUrl(asset._id))).map((asset) => asset._id);
  if (orphans.length) await ImageAsset.deleteMany({ _id: { $in: orphans } });
  return orphans.length;
}

module.exports = { MAX_IMAGE_BYTES, uploadImage, getImage, deleteUnusedImages, deleteOrphanImages };
