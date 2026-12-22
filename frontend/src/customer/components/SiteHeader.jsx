import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, m } from "motion/react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useReducedMotion } from "../../hooks/useReducedMotion.js";
import { getMotionVariants, MOTION_DURATION } from "../../lib/motion.js";
import { STORE_CONTACT } from "../../utils/store.js";
import { useBrands } from "../../hooks/useBrands.js";
import { CartIcon, HeartIcon, SearchIcon, UserIcon } from "./icons.jsx";
import { useFavorites } from "../../hooks/useFavorites.js";

export default function SiteHeader({ cartCount, onOpenCart, searchValue = "" }) {
  const brands = useBrands();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [currentSearchParams] = useSearchParams();
  const { user, loading, logout } = useAuth();
  const { favorites } = useFavorites();
  const shouldReduceMotion = useReducedMotion();
  const badgeVariants = getMotionVariants(shouldReduceMotion).scaleIn;
  const [search, setSearch] = useState(searchValue);
  useEffect(() => setSearch(searchValue), [searchValue]);
  function submitSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    ["brand", "ram", "storage", "minPrice", "maxPrice", "sort"].forEach((key) => {
      const value = currentSearchParams.get(key);
      if (value) next.set(key, value);
    });
    if (search.trim()) next.set("search", search.trim());
    navigate({ pathname: "/", search: next.toString() ? `?${next}` : "", hash: "#products" });
    setMenuOpen(false);
  }
  return (
    <>
      <div className="topline">
        <div className="container">
          <span>Hàng chính hãng · Giao hàng toàn quốc</span>
          <span>
            Hotline: <a href={`tel:${STORE_CONTACT.hotline}`}>{STORE_CONTACT.hotlineDisplay}</a> · {STORE_CONTACT.hours}
          </span>
        </div>
      </div>
      <header className="site-header">
        <div className="container">
          <div className="header-main">
            <button
              className="mobile-menu"
              type="button"
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-controls="store-header-nav"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <Link className="logo" to="/">
              <span className="logo-mark">QN</span>QN-Mobiles
            </Link>
            <form className="searchbox" role="search" onSubmit={submitSearch}>
              <input
                type="search"
                placeholder="Bạn đang tìm điện thoại nào?"
                aria-label="Tìm kiếm điện thoại"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button type="submit" aria-label="Tìm kiếm">
                <SearchIcon />
              </button>
            </form>
            <div className="header-utilities">
              {loading ? (
                <span className="account-placeholder" aria-hidden="true" />
              ) : user ? (
                <div className="header-account">
                  <Link className="header-link" to="/orders" aria-label="Đơn hàng của tôi">
                    <UserIcon />
                    <span className="header-user-name" title={user.name}>
                      {user.name}
                    </span>
                  </Link>
                  <button className="header-logout" type="button" onClick={logout} aria-label="Đăng xuất">
                    Đăng xuất
                  </button>
                </div>
              ) : (
                <div className="header-account">
                  <Link className="header-link" to="/login" state={{ from: location }} aria-label="Đăng nhập">
                    <UserIcon />
                    <span>Đăng nhập</span>
                  </Link>
                  <Link className="header-register" to="/register">
                    Đăng ký
                  </Link>
                </div>
              )}
              <Link
                className="header-link favorites-link"
                to="/favorites"
                aria-label={`Sản phẩm yêu thích (${favorites.length})`}
              >
                <HeartIcon />
                {favorites.length > 0 && <b className="favorites-badge">{favorites.length}</b>}
              </Link>
              <button className="header-link cart-trigger" type="button" onClick={onOpenCart} aria-label="Giỏ hàng">
                <CartIcon />
                <span>Giỏ hàng</span>
                <AnimatePresence initial={false} mode="wait">
                  <m.b
                    key={cartCount}
                    className="cart-badge"
                    variants={badgeVariants}
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    transition={{ duration: shouldReduceMotion ? MOTION_DURATION.fast : MOTION_DURATION.normal }}
                  >
                    {cartCount}
                  </m.b>
                </AnimatePresence>
              </button>
            </div>
          </div>
          <div className="header-sub">
            <nav className="brand-nav" aria-label="Chọn thương hiệu">
              <a href="/#products">Tất cả điện thoại</a>
              {brands.map(([brand, label]) => (
                <a key={brand} href={`/?brand=${brand}#products`}>
                  {brand === "APPLE" ? "iPhone" : label.replace(" / iPhone", "")}
                </a>
              ))}
            </nav>
            <nav
              id="store-header-nav"
              className={`header-nav${menuOpen ? " is-open" : ""}`}
              aria-label="Điều hướng chính"
            >
              <a className="nav-phones" href="/#products" onClick={() => setMenuOpen(false)}>
                Điện thoại
              </a>
              <Link to="/about" onClick={() => setMenuOpen(false)}>
                Giới thiệu
              </Link>
              <Link to="/order-lookup" onClick={() => setMenuOpen(false)}>
                Tra cứu đơn hàng
              </Link>
              <Link to="/about#contact" onClick={() => setMenuOpen(false)}>
                Liên hệ
              </Link>
              {user?.role === "admin" && (
                <Link to="/admin" onClick={() => setMenuOpen(false)}>
                  Quản lý
                </Link>
              )}
              <div className="mobile-account-links">
                {loading ? (
                  <span className="account-placeholder" aria-hidden="true" />
                ) : user ? (
                  <>
                    <span className="mobile-user-name" title={user.name}>
                      {user.name}
                    </span>
                    <Link to="/orders" onClick={() => setMenuOpen(false)}>
                      Đơn hàng của tôi
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMenuOpen(false);
                      }}
                      aria-label="Đăng xuất"
                    >
                      Đăng xuất
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" state={{ from: location }} onClick={() => setMenuOpen(false)}>
                      Đăng nhập
                    </Link>
                    <Link to="/register" onClick={() => setMenuOpen(false)}>
                      Đăng ký
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        </div>
      </header>
    </>
  );
}
