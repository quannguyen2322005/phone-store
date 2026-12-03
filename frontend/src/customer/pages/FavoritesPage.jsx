import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/Footer.jsx";
import ProductCard from "../components/ProductCard.jsx";
import { useCartCount } from "../../hooks/useCartCount.js";
import { useFavorites } from "../../hooks/useFavorites.js";
import { api } from "../../services/api.js";

export default function FavoritesPage({ addProductById, onOpenCart, setToast }) {
  const cartCount = useCartCount();
  const { favorites, toggleFavorite, removeFavorites } = useFavorites();
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [failedIds, setFailedIds] = useState([]);
  const favoriteKey = favorites.join(",");

  // Tải thông tin các sản phẩm chưa có; sản phẩm đã bị xóa (404) được bỏ khỏi danh sách yêu thích.
  useEffect(() => {
    let active = true;
    const ids = favoriteKey ? favoriteKey.split(",") : [];
    const missing = ids.filter((id) => !products[id]);
    if (!missing.length) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    Promise.allSettled(missing.map((id) => api.getProduct(id))).then((results) => {
      if (!active) return;
      const loaded = {};
      const removed = [];
      const failed = [];
      results.forEach((result, index) => {
        if (result.status === "fulfilled") loaded[missing[index]] = result.value.product;
        else if ([400, 404].includes(result.reason?.status)) removed.push(missing[index]);
        else failed.push(missing[index]);
      });
      setProducts((current) => ({ ...current, ...loaded }));
      setFailedIds(failed);
      if (removed.length) removeFavorites(removed);
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // products chỉ dùng để bỏ qua sản phẩm đã tải; không cần chạy lại khi nó đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteKey, removeFavorites]);

  const visible = favorites.map((id) => products[id]).filter(Boolean);

  function unfavorite(id) {
    toggleFavorite(id);
    setToast({ message: "Đã bỏ khỏi danh sách yêu thích." });
  }

  return (
    <div className="account-page">
      <SiteHeader cartCount={cartCount} onOpenCart={onOpenCart} />
      <main className="container favorites-page">
        <div className="my-orders-heading">
          <div>
            <span className="hero-label">Lưu trên trình duyệt này</span>
            <h1>Sản phẩm yêu thích</h1>
          </div>
          {favorites.length > 0 && <p>{favorites.length} sản phẩm</p>}
        </div>

        {failedIds.length > 0 && (
          <p className="catalog-error" role="status">
            Chưa tải được {failedIds.length} sản phẩm. Vui lòng tải lại trang.
          </p>
        )}

        {!loading && favorites.length === 0 ? (
          <div className="empty-state">
            <strong>Chưa có sản phẩm yêu thích</strong>
            Bấm biểu tượng trái tim trên sản phẩm để lưu lại và so sánh sau.
            <br />
            <Link className="button" to="/#products">
              Xem điện thoại
            </Link>
          </div>
        ) : (
          <div className="product-grid favorites-grid" aria-busy={loading}>
            {visible.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                favorite
                onFavorite={() => unfavorite(product._id)}
                onAdd={() => addProductById(product._id)}
              />
            ))}
            {loading &&
              favorites
                .filter((id) => !products[id])
                .map((id) => (
                  <div className="product-skeleton" key={id} aria-hidden="true">
                    <span />
                    <div>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
