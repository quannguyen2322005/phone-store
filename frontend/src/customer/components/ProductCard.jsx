import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { money } from "../../utils/format.js";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { getMotionVariants, MOTION_DURATION, MOTION_EASING } from "../../lib/motion.js";
import ProductImage from "./ProductImage.jsx";
import { HeartIcon } from "./icons.jsx";

export default function ProductCard({ product, favorite, onFavorite, onAdd }) {
  const shouldReduceMotion = useReducedMotion();
  const cardVariants = getMotionVariants(shouldReduceMotion).slideUp;
  const variant = product.variants?.find((item) => item.stock > 0) || product.variants?.[0];
  const price = variant?.price ?? product.salePrice;
  const original = variant?.originalPrice ?? product.originalPrice;
  return (
    <motion.article
      className="product-card"
      variants={cardVariants}
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING }}
    >
      <div className="product-image">
        <Link to={`/product/${product._id}`} aria-label={`Xem ${product.name}`}>
          <ProductImage
            name={product.name}
            source={product.images?.[0]}
            alt={product.name}
            width="800"
            height="800"
            loading="lazy"
            sizes="(max-width: 700px) 46vw, (max-width: 980px) 33vw, 300px"
          />
        </Link>
        {product.featured && <span className="product-badge">Nổi bật</span>}
        <button
          className={`product-favorite${favorite ? " is-selected" : ""}`}
          type="button"
          aria-label={favorite ? "Bỏ yêu thích" : "Thêm yêu thích"}
          onClick={onFavorite}
        >
          <HeartIcon />
        </button>
      </div>
      <div className="product-content">
        <div className="product-brand">{product.brand}</div>
        <h3 title={product.name}>
          <Link to={`/product/${product._id}`}>{product.name}</Link>
        </h3>
        <div className="product-spec-line">
          <span>{product.specs?.ram || "—"} RAM</span>
          <span>{variant?.storage || "Nhiều phiên bản"}</span>
        </div>
        <div className="product-price-line">
          <span className="product-price">{money(price)}</span>
          {original > price && <del className="product-old-price">{money(original)}</del>}
        </div>
        <div className="product-card-footer">
          <span className="stock-label">{product.stock > 0 ? `Còn ${product.stock} máy` : "Tạm hết hàng"}</span>
          <button className="button small" type="button" disabled={product.stock < 1} onClick={onAdd}>
            Thêm giỏ
          </button>
        </div>
      </div>
    </motion.article>
  );
}
