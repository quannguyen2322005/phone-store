const mongoose = require("mongoose");
const ImageAsset = require("../models/ImageAsset");
const Product = require("../models/Product");
const { httpError } = require("../utils/httpError");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_URL_PATTERN = /^\/api\/images\/([a-f0-9]{24})$/i;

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

module.exports = { MAX_IMAGE_BYTES, uploadImage, getImage, deleteUnusedImages };
