import { useEffect, useState } from "react";
import { api } from "../../services/api.js";
import { productImageSource, productImageSrcSet } from "../../utils/images.js";

const PLACEHOLDER = "/images/placeholder.svg";
// Dữ liệu mẫu cũ còn URL Unsplash chung, có thể hiển thị nhầm mẫu điện thoại.
const isLegacyImage = (source) => source.startsWith("https://images.unsplash.com/");

export default function ProductImage({ name, alt, source, sizes, ...props }) {
  // Ưu tiên ảnh lưu trong dữ liệu; nếu lỗi thì thử ảnh theo tên sản phẩm, cuối cùng là ảnh giữ chỗ.
  const stored = source && !isLegacyImage(source) ? api.assetUrl(source) : "";
  const candidates = [...new Set([stored, productImageSource(name)])].filter(Boolean);
  const candidateKey = candidates.join("|");
  const [failedCount, setFailedCount] = useState(0);
  useEffect(() => setFailedCount(0), [candidateKey]);
  const current = candidates[failedCount] || PLACEHOLDER;
  const srcSet = sizes ? productImageSrcSet(current) : undefined;
  return (
    <img
      {...props}
      src={current}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      decoding={props.decoding || "async"}
      onError={() => {
        if (current !== PLACEHOLDER) setFailedCount((count) => count + 1);
      }}
    />
  );
}
