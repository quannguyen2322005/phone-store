export const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const productImageSource = (name) => `/images/products-optimized/${slugify(name)}.webp`;

// Ảnh trong products-optimized có thêm bản 400px (tên-400.webp) do scripts/optimize-images.mjs tạo.
const OPTIMIZED_IMAGE = /^\/images\/products-optimized\/([a-z0-9-]+)\.webp$/;
export const productImageSrcSet = (source) => {
  const match = OPTIMIZED_IMAGE.exec(source);
  if (!match) return undefined;
  return `/images/products-optimized/${match[1]}-400.webp 400w, ${source} 800w`;
};
