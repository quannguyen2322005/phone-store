import { Link } from "react-router-dom";
import { m } from "motion/react";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/Footer.jsx";
import ProductCard from "../components/ProductCard.jsx";
import Hero from "../components/Hero.jsx";
import ServiceRow from "../components/ServiceRow.jsx";
import { FilterControls } from "../components/StoreFilters.jsx";
import { useCartCount } from "../../hooks/useCartCount.js";
import { useStoreCatalog } from "../../hooks/useStoreCatalog.js";
import { useBrands } from "../../hooks/useBrands.js";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { api } from "../../services/api.js";
import { getMotionVariants, MOTION_EASING, MOTION_DURATION } from "../../lib/motion.js";
import { BRANDS } from "../../utils/store.js";

export default function StorePage({ addProductById, setToast, onOpenCart }) {
  const brands = useBrands();
  const {
    filters,
    setPriceDraft,
    searchInput,
    setSearchInput,
    products,
    pagination,
    loading,
    loadError,
    filterDrawerOpen,
    setFilterDrawerOpen,
    filterDrawerRef,
    productsRef,
    favorites,
    toggleFavorite,
    toggleFilter,
    updateQuery,
    updateFilter,
    clearFilters,
    totalPages,
    pages,
    activeChips,
    activeFilterCount,
    filterProps,
  } = useStoreCatalog({ setToast });
  const shouldReduceMotion = useReducedMotion();
  const drawerVariants = getMotionVariants(shouldReduceMotion).scaleIn;
  const cartCount = useCartCount();
  return (
    <div className="store-page">
      <SiteHeader cartCount={cartCount} onOpenCart={onOpenCart} searchValue={searchInput} />
      <main className="container">
        <Hero />
        <ServiceRow />
        <section className="intro-band">
          <div className="intro-copy">
            <span className="hero-label">Về cửa hàng</span>
            <h2>Điện thoại chính hãng, thông tin rõ ràng.</h2>
            <p>Xem giá, phiên bản và tình trạng hàng trước khi chọn mua. Cần hỗ trợ, cửa hàng luôn sẵn sàng tư vấn.</p>
            <Link className="button secondary" to="/about">
              Thông tin cửa hàng
            </Link>
          </div>
          <div className="intro-stats">
            <div>
              <strong>{BRANDS.length}</strong>
              <span>Thương hiệu điện thoại</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>Hàng chính hãng</span>
            </div>
            <div>
              <strong>8–22h</strong>
              <span>Hỗ trợ mỗi ngày</span>
            </div>
          </div>
        </section>
        <section id="products">
          <div className="catalog-layout">
            <aside className="filter-panel desktop-filter-panel" aria-label="Bộ lọc sản phẩm">
              <FilterControls {...filterProps} brands={brands} />
            </aside>
            <div>
              <div className="catalog-mobile-filter">
                <button type="button" className="button secondary" onClick={() => setFilterDrawerOpen(true)}>
                  Bộ lọc ({activeFilterCount})
                </button>
              </div>
              <div className="catalog-toolbar">
                <div className="catalog-heading">
                  <h2>Điện thoại nổi bật</h2>
                  <p>
                    {loading
                      ? "Đang tải sản phẩm..."
                      : loadError
                        ? "Không thể kết nối"
                        : `${pagination.total || 0} sản phẩm`}
                  </p>
                </div>
                <select
                  className="sort-select"
                  aria-label="Sắp xếp sản phẩm"
                  value={filters.sort}
                  onChange={(event) => updateFilter("sort", event.target.value)}
                >
                  <option value="">Sắp xếp: Nổi bật</option>
                  <option value="price_asc">Giá: Thấp đến cao</option>
                  <option value="price_desc">Giá: Cao đến thấp</option>
                  <option value="newest">Mới nhất</option>
                </select>
              </div>
              {activeChips.length > 0 && (
                <div className="active-filter-chips" aria-label="Bộ lọc đang áp dụng">
                  {activeChips.map((chip, index) => (
                    <button
                      type="button"
                      key={`${chip.key}-${chip.value || index}`}
                      className="filter-chip"
                      onClick={() => {
                        if (chip.key === "price") {
                          updateQuery({ minPrice: "", maxPrice: "" });
                          setPriceDraft({ minPrice: "", maxPrice: "" });
                        } else if (chip.key === "search") {
                          setSearchInput("");
                          updateFilter("search", "");
                        } else toggleFilter(chip.key, chip.value, false);
                      }}
                    >
                      {chip.label}
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                  <button className="clear-filter" type="button" onClick={clearFilters}>
                    Xóa tất cả
                  </button>
                </div>
              )}
              {loadError && products.length > 0 && (
                <p className="catalog-error" role="status">
                  Không thể tải bộ lọc mới. Đang giữ danh sách trước đó.
                </p>
              )}
              <m.div
                ref={productsRef}
                className={`product-grid${loading && products.length ? " is-loading" : ""}`}
                aria-live="polite"
                aria-busy={loading}
                variants={{
                  hidden: { opacity: 1 },
                  visible: {
                    opacity: 1,
                    transition: { staggerChildren: shouldReduceMotion ? 0 : 0.035, ease: MOTION_EASING },
                  },
                }}
                initial="hidden"
                animate={loading && !products.length ? "hidden" : "visible"}
              >
                {loading && products.length === 0 ? (
                  Array.from({ length: 6 }, (_, index) => (
                    <div className="product-skeleton" key={index} aria-hidden="true">
                      <span />
                      <div>
                        <i />
                        <i />
                        <i />
                      </div>
                    </div>
                  ))
                ) : loadError && products.length === 0 ? (
                  <div className="empty-state">
                    <strong>Không tải được sản phẩm</strong>
                    {loadError}
                    <br />
                    <br />
                    Hãy kiểm tra kết nối API tại {api.baseUrl}.
                  </div>
                ) : products.length ? (
                  products.map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      favorite={favorites.includes(product._id)}
                      onFavorite={() => toggleFavorite(product._id)}
                      onAdd={() => addProductById(product._id)}
                    />
                  ))
                ) : (
                  <div className="empty-state">
                    <strong>Chưa tìm thấy điện thoại phù hợp</strong>Thử đổi từ khóa hoặc xóa bộ lọc để xem thêm sản
                    phẩm.
                    <br />
                    <button className="button secondary" type="button" onClick={clearFilters}>
                      Xóa bộ lọc
                    </button>
                  </div>
                )}
              </m.div>
              {!loadError && totalPages > 1 && (
                <nav className="pagination" aria-label="Phân trang">
                  <button
                    type="button"
                    className="pagination-step"
                    disabled={filters.page <= 1}
                    onClick={() => updateQuery({ page: filters.page - 1 }, { resetPage: false })}
                  >
                    Trước
                  </button>
                  {pages.map((item, index) =>
                    item === "ellipsis" ? (
                      <span className="pagination-gap" key={`gap-${index}`} aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        type="button"
                        key={item}
                        className={filters.page === item ? "active" : ""}
                        aria-label={`Trang ${item}`}
                        aria-current={filters.page === item ? "page" : undefined}
                        onClick={() => updateQuery({ page: item }, { resetPage: false })}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    className="pagination-step"
                    disabled={filters.page >= totalPages}
                    onClick={() => updateQuery({ page: filters.page + 1 }, { resetPage: false })}
                  >
                    Sau
                  </button>
                </nav>
              )}
            </div>
          </div>
          <m.dialog
            ref={filterDrawerRef}
            className="filter-drawer"
            onClose={() => setFilterDrawerOpen(false)}
            onCancel={(event) => {
              event.preventDefault();
              setFilterDrawerOpen(false);
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setFilterDrawerOpen(false);
            }}
            aria-label="Bộ lọc sản phẩm"
            aria-modal="true"
            variants={drawerVariants}
            initial={false}
            animate={filterDrawerOpen ? "visible" : "hidden"}
            transition={{
              duration: shouldReduceMotion ? MOTION_DURATION.fast : MOTION_DURATION.normal,
              ease: MOTION_EASING,
            }}
            onAnimationComplete={(definition) => {
              if (definition === "hidden" && !filterDrawerOpen && filterDrawerRef.current?.open) {
                filterDrawerRef.current.close();
              }
            }}
          >
            <div className="filter-drawer-inner">
              <button
                type="button"
                className="filter-drawer-close"
                aria-label="Đóng bộ lọc"
                onClick={() => setFilterDrawerOpen(false)}
              >
                ×
              </button>
              <FilterControls {...filterProps} brands={brands} />
              <button className="button filter-results-button" type="button" onClick={() => setFilterDrawerOpen(false)}>
                Xem {pagination.total || 0} sản phẩm
              </button>
            </div>
          </m.dialog>
        </section>
      </main>
      <Footer />
    </div>
  );
}
