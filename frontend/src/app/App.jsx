import { lazy, Suspense, useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, domAnimation, LazyMotion, m } from "motion/react";
import { api } from "../services/api.js";
import { ProtectedRoute } from "../context/AuthContext.jsx";
import StorePage from "../customer/pages/StorePage.jsx";
import CartDrawer from "../customer/components/CartDrawer.jsx";
import { useCart } from "../hooks/useCart.js";
import { useReducedMotion } from "../hooks/useReducedMotion.js";
import { getMotionVariants } from "../lib/motion.js";

// Trang quản trị dùng Mantine nên tải riêng, khách mua hàng không phải tải phần này.
const AdminPage = lazy(() => import("../admin/pages/AdminPage.jsx"));

// Trang chủ tải ngay; các trang khác tách thành file riêng và chỉ tải khi khách mở tới.
const LoginPage = lazy(() => import("../customer/pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("../customer/pages/RegisterPage.jsx"));
const OrderSuccessPage = lazy(() => import("../customer/pages/OrderSuccessPage.jsx"));
const OrderLookupPage = lazy(() => import("../customer/pages/OrderLookupPage.jsx"));
const ProductPage = lazy(() => import("../customer/pages/ProductPage.jsx"));
const AboutPage = lazy(() => import("../customer/pages/AboutPage.jsx"));
const NotFoundPage = lazy(() => import("../customer/pages/NotFoundPage.jsx"));
const MyOrdersPage = lazy(() => import("../customer/pages/MyOrdersPage.jsx"));
const FavoritesPage = lazy(() => import("../customer/pages/FavoritesPage.jsx"));
// Khung chat chỉ tải khi khách mở trang mua hàng, không nằm trong gói chính.
const ChatWidget = lazy(() => import("../customer/components/ChatWidget.jsx"));

function CustomerRoute({ children }) {
  const shouldReduceMotion = useReducedMotion();
  const variants = getMotionVariants(shouldReduceMotion).slideUp;

  return (
    <m.div className="customer-route" variants={variants} initial="hidden" animate="visible" exit="hidden">
      <Suspense fallback={<div className="page-loading" aria-busy="true" aria-label="Đang tải trang" />}>
        {children}
      </Suspense>
    </m.div>
  );
}

function App() {
  const [cartOpen, setCartOpen] = useState(window.location.hash === "#cart");
  const [toast, setToast] = useState(null);
  const { cart, setCart, cartSync, refreshCart, addToCart, adjustCart, removeUnavailable, clearCartSync } = useCart(
    setToast,
    cartOpen,
  );
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.hash === "#cart") setCartOpen(true);
    else setCartOpen(false);
    window.requestAnimationFrame(() => {
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (location.pathname.startsWith("/product/")) return;
    if (location.pathname.startsWith("/admin")) document.title = "Quản lý cửa hàng — QN-Mobiles";
    else if (location.pathname.startsWith("/about")) document.title = "Giới thiệu — QN-Mobiles";
    else if (location.pathname === "/orders") document.title = "Đơn hàng của tôi — QN-Mobiles";
    else if (location.pathname === "/favorites") document.title = "Sản phẩm yêu thích — QN-Mobiles";
    else document.title = "QN-Mobiles — Smartphone chính hãng";
  }, [location.pathname]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function addProductById(id) {
    try {
      const { product } = await api.getProduct(id);
      const variant = product.variants?.find((item) => item.stock > 0) || product.variants?.[0];
      addToCart(product, variant);
    } catch (error) {
      setToast({ message: error.message, error: true });
    }
  }

  const openCart = () => setCartOpen(true);

  return (
    // Chỉ nạp phần hiệu ứng cần dùng (variants, exit, hover) thay vì toàn bộ thư viện motion.
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route
            path="/login"
            element={
              <CustomerRoute>
                <LoginPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/register"
            element={
              <CustomerRoute>
                <RegisterPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/order-success/:code"
            element={
              <CustomerRoute>
                <OrderSuccessPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/order-lookup"
            element={
              <CustomerRoute>
                <OrderLookupPage />
              </CustomerRoute>
            }
          />
          <Route
            path="/favorites"
            element={
              <CustomerRoute>
                <FavoritesPage addProductById={addProductById} onOpenCart={openCart} setToast={setToast} />
              </CustomerRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <CustomerRoute>
                  <MyOrdersPage onOpenCart={openCart} setToast={setToast} />
                </CustomerRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/"
            element={
              <CustomerRoute>
                <StorePage addProductById={addProductById} setToast={setToast} onOpenCart={openCart} />
              </CustomerRoute>
            }
          />
          <Route
            path="/about"
            element={
              <CustomerRoute>
                <AboutPage onOpenCart={openCart} />
              </CustomerRoute>
            }
          />
          <Route
            path="/about.html"
            element={
              <CustomerRoute>
                <AboutPage onOpenCart={openCart} />
              </CustomerRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute admin>
                <Suspense
                  fallback={
                    <main className="container page-shell">
                      <div className="empty-state">Đang tải trang quản trị...</div>
                    </main>
                  }
                >
                  <AdminPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin.html"
            element={
              <ProtectedRoute admin>
                <Suspense
                  fallback={
                    <main className="container page-shell">
                      <div className="empty-state">Đang tải trang quản trị...</div>
                    </main>
                  }
                >
                  <AdminPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/product/:id"
            element={
              <CustomerRoute>
                <ProductPage addToCart={addToCart} onOpenCart={openCart} />
              </CustomerRoute>
            }
          />
          <Route
            path="*"
            element={
              <CustomerRoute>
                <NotFoundPage />
              </CustomerRoute>
            }
          />
        </Routes>
      </AnimatePresence>
      {!location.pathname.startsWith("/admin") && (
        <CartDrawer
          cart={cart}
          cartSync={cartSync}
          open={cartOpen}
          onClose={() => {
            setCartOpen(false);
            if (location.hash === "#cart") navigate(location.pathname);
          }}
          onRefreshCart={refreshCart}
          onRemoveUnavailable={removeUnavailable}
          onClearCartSync={clearCartSync}
          adjustCart={adjustCart}
          setCart={setCart}
          setToast={setToast}
        />
      )}
      {!location.pathname.startsWith("/admin") && (
        <Suspense fallback={null}>
          <ChatWidget />
        </Suspense>
      )}
      {toast && (
        <div className={`toast is-visible${toast.error ? " error" : ""}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </LazyMotion>
  );
}

export default App;
