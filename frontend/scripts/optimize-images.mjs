import { readdir, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const sourceDirectory = path.resolve("public/images/products");
const outputDirectory = path.resolve("public/images/products-optimized");
const supportedExtensions = new Set([".png", ".jpg", ".jpeg", ".webp"]);

// Mọi ảnh ra cùng một khung vuông nền trắng để lưới sản phẩm đều nhau.
const CANVAS_SIZE = 800;
const SMALL_SIZE = 400;
// Máy chiếm tối đa 88% khung, phần còn lại là lề đều bốn phía.
const PRODUCT_SIZE = Math.round(CANVAS_SIZE * 0.88);
const BACKGROUND = { r: 255, g: 255, b: 255, alpha: 1 };
// Ảnh ngang quá tỉ lệ này thường là ảnh lifestyle có phông nền, không cắt viền được.
const LIFESTYLE_RATIO = 1.3;

async function normalizeProductImage(inputPath) {
  const flattened = await sharp(inputPath).rotate().flatten({ background: BACKGROUND }).toBuffer();
  const { width, height } = await sharp(flattened).metadata();

  if (width / height > LIFESTYLE_RATIO) {
    const buffer = await sharp(flattened)
      .resize(CANVAS_SIZE, CANVAS_SIZE, { fit: "cover", position: sharp.strategy.attention })
      .toBuffer();
    return { buffer, mode: "cắt vuông (ảnh ngang)" };
  }

  const trimmed = await sharp(flattened)
    .trim({ background: "#ffffff", threshold: 18 })
    .toBuffer({ resolveWithObject: true });
  const { width: productWidth, height: productHeight } = trimmed.info;
  const scale = PRODUCT_SIZE / Math.max(productWidth, productHeight);
  const fitted = await sharp(trimmed.data)
    .resize({ width: PRODUCT_SIZE, height: PRODUCT_SIZE, fit: "inside", kernel: "lanczos3" })
    .toBuffer({ resolveWithObject: true });
  const left = Math.floor((CANVAS_SIZE - fitted.info.width) / 2);
  const top = Math.floor((CANVAS_SIZE - fitted.info.height) / 2);
  const buffer = await sharp(fitted.data)
    .extend({
      left,
      right: CANVAS_SIZE - fitted.info.width - left,
      top,
      bottom: CANVAS_SIZE - fitted.info.height - top,
      background: BACKGROUND,
    })
    .toBuffer();
  return { buffer, mode: scale > 1.5 ? `phóng ${scale.toFixed(1)}x — nên thay ảnh nét hơn` : "cắt viền, căn giữa" };
}

await mkdir(outputDirectory, { recursive: true });
const entries = await readdir(sourceDirectory, { withFileTypes: true });
const imageFiles = entries
  .filter((entry) => entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase()))
  .sort((left, right) => left.name.localeCompare(right.name));

if (imageFiles.length === 0) {
  console.log("Không tìm thấy ảnh PNG, JPG hoặc WebP để tối ưu.");
  process.exit(0);
}

const results = [];
for (const entry of imageFiles) {
  const inputPath = path.join(sourceDirectory, entry.name);
  const outputName = `${path.parse(entry.name).name}.webp`;
  const outputPath = path.join(outputDirectory, outputName);
  const beforeBytes = (await stat(inputPath)).size;

  const { buffer, mode } = await normalizeProductImage(inputPath);
  await sharp(buffer).webp({ quality: 82, effort: 5 }).toFile(outputPath);
  // Bản 400px cho thẻ sản phẩm trên điện thoại (dùng qua srcset).
  await sharp(buffer)
    .resize(SMALL_SIZE, SMALL_SIZE)
    .webp({ quality: 80, effort: 5 })
    .toFile(path.join(outputDirectory, `${path.parse(entry.name).name}-${SMALL_SIZE}.webp`));

  const afterBytes = (await stat(outputPath)).size;
  results.push({ file: entry.name, beforeBytes, outputName, afterBytes, mode });
}

const totalBefore = results.reduce((sum, item) => sum + item.beforeBytes, 0);
const totalAfter = results.reduce((sum, item) => sum + item.afterBytes, 0);
const rows = results.map(({ file, beforeBytes, afterBytes, mode }) => ({
  "Ảnh gốc": file,
  "Trước (KB)": (beforeBytes / 1024).toFixed(1),
  "Sau (KB)": (afterBytes / 1024).toFixed(1),
  "Xử lý": mode,
}));
console.table(rows);
console.log(
  `Tổng: ${(totalBefore / 1024 / 1024).toFixed(2)} MiB → ${(totalAfter / 1024 / 1024).toFixed(2)} MiB (${((1 - totalAfter / totalBefore) * 100).toFixed(1)}% giảm).`,
);
console.log(`Ảnh gốc được giữ nguyên tại ${sourceDirectory}; ảnh đã tối ưu nằm ở ${outputDirectory}.`);
