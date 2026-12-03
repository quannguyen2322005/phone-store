// Chuẩn hóa ảnh sản phẩm ngay trên trình duyệt trước khi tải lên, cùng quy chuẩn với scripts/optimize-images.mjs:
// cắt viền trắng/trong suốt, căn giữa trên nền trắng 800×800, máy chiếm 88% khung, nén WebP.
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const CANVAS_SIZE = 800;
const PRODUCT_SIZE = Math.round(CANVAS_SIZE * 0.88);
const PROBE_SIZE = 400;

// Hộp bao phần nội dung: điểm ảnh không trong suốt và không gần trắng.
export function findContentBox(pixels, width, height, whiteThreshold = 245) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const visible = pixels[index + 3] > 16;
      const notWhite =
        pixels[index] < whiteThreshold || pixels[index + 1] < whiteThreshold || pixels[index + 2] < whiteThreshold;
      if (visible && notWhite) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, width, height };
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export async function prepareProductImage(file) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new Error("Chỉ nhận ảnh JPG, PNG hoặc WebP.");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("Ảnh gốc tối đa 15MB.");

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy thử ảnh khác.");
  }
  try {
    // Dò viền trên bản thu nhỏ cho nhanh, rồi quy đổi về tọa độ ảnh gốc.
    const scale = Math.min(1, PROBE_SIZE / Math.max(bitmap.width, bitmap.height));
    const probeWidth = Math.max(1, Math.round(bitmap.width * scale));
    const probeHeight = Math.max(1, Math.round(bitmap.height * scale));
    const probe = document.createElement("canvas");
    probe.width = probeWidth;
    probe.height = probeHeight;
    const probeContext = probe.getContext("2d", { willReadFrequently: true });
    probeContext.fillStyle = "#fff";
    probeContext.fillRect(0, 0, probeWidth, probeHeight);
    probeContext.drawImage(bitmap, 0, 0, probeWidth, probeHeight);
    const box = findContentBox(probeContext.getImageData(0, 0, probeWidth, probeHeight).data, probeWidth, probeHeight);

    const sourceX = Math.max(0, (box.x - 1) / scale);
    const sourceY = Math.max(0, (box.y - 1) / scale);
    const sourceWidth = Math.min(bitmap.width - sourceX, (box.width + 2) / scale);
    const sourceHeight = Math.min(bitmap.height - sourceY, (box.height + 2) / scale);
    const fit = PRODUCT_SIZE / Math.max(sourceWidth, sourceHeight);
    const drawWidth = sourceWidth * fit;
    const drawHeight = sourceHeight * fit;

    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    context.imageSmoothingQuality = "high";
    context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      (CANVAS_SIZE - drawWidth) / 2,
      (CANVAS_SIZE - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );

    let blob = await canvasToBlob(canvas, "image/webp", 0.85);
    // Trình duyệt không hỗ trợ xuất WebP sẽ trả PNG; khi đó dùng JPEG cho nhẹ.
    if (!blob || blob.type !== "image/webp") blob = await canvasToBlob(canvas, "image/jpeg", 0.88);
    if (!blob) throw new Error("Không xử lý được ảnh này. Hãy thử ảnh khác.");
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error("Ảnh sau khi xử lý vẫn vượt quá 2MB.");
    return blob;
  } finally {
    bitmap.close?.();
  }
}
