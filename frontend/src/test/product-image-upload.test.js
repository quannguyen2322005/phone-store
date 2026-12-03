import { describe, expect, it } from "vitest";
import { findContentBox } from "../utils/productImageUpload.js";

// Tạo ảnh RGBA nền trắng (hoặc trong suốt) với một khối màu.
function makePixels(width, height, block, { transparent = false } = {}) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const inside = x >= block.x && x < block.x + block.width && y >= block.y && y < block.y + block.height;
      pixels.set(inside ? [20, 30, 40, 255] : transparent ? [0, 0, 0, 0] : [255, 255, 255, 255], index);
    }
  }
  return pixels;
}

describe("findContentBox", () => {
  it("tìm đúng vùng máy trên nền trắng", () => {
    const block = { x: 3, y: 5, width: 4, height: 7 };
    expect(findContentBox(makePixels(12, 16, block), 12, 16)).toEqual(block);
  });

  it("bỏ qua nền trong suốt", () => {
    const block = { x: 0, y: 2, width: 5, height: 3 };
    expect(findContentBox(makePixels(8, 8, block, { transparent: true }), 8, 8)).toEqual(block);
  });

  it("ảnh toàn trắng giữ nguyên khung", () => {
    expect(findContentBox(makePixels(6, 4, { x: 0, y: 0, width: 0, height: 0 }), 6, 4)).toEqual({
      x: 0,
      y: 0,
      width: 6,
      height: 4,
    });
  });
});
