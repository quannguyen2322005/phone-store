import { lazy, Suspense, useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { api } from "../services/api.js";
import { ProtectedRoute } from "../context/AuthContext.jsx";
import LoginPage from "../customer/pages/LoginPage.jsx";
import RegisterPage from "../customer/pages/RegisterPage.jsx";
import OrderSuccessPage from "../customer/pages/OrderSuccessPage.jsx";
import OrderLookupPage from "../customer/pages/OrderLookupPage.jsx";
import StorePage from "../customer/pages/StorePage.jsx";
import ProductPage from "../customer/pages/ProductPage.jsx";
import AboutPage from "../customer/pages/AboutPage.jsx";
import NotFoundPage from "../customer/pages/NotFoundPage.jsx";
import MyOrdersPage from "../customer/pages/MyOrdersPage.jsx";
import FavoritesPage from "../customer/pages/FavoritesPage.jsx";
import CartDrawer from "../customer/components/CartDrawer.jsx";
import { useCart } from "../hooks/useCart.js";
import { useReducedMotion } from "../hooks/useReducedMotion.js";
import { getMotionVariants } from "../lib/motion.js";

// Trang quản trị dùng Mantine nên tải riêng, khách mua hàng không phải tải phần này.
const AdminPage = lazy(() => import("../admin/pages/AdminPage.jsx"));

function CustomerRoute({ children }) {
  const shouldReduceMotion = useReducedMotion();
  const variants = getMotionVariants(shouldReduceMotion).slideUp;

  return (
    <motion.div className="customer-route" variants={variants} initial="hidden" animate="visible" exit="hidden">
      {children}
    </motion.div>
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
    <>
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
            path="/admin"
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
      {toast && (
        <div className={`toast is-visible${toast.error ? " error" : ""}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </>
  );
}

export default App;
