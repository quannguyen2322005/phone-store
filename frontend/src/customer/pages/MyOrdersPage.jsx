import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/Footer.jsx";
import ProductImage from "../components/ProductImage.jsx";
import AddressBook from "../components/AddressBook.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCartCount } from "../../hooks/useCartCount.js";
import { api } from "../../services/api.js";
import { money } from "../../utils/format.js";

const STATUS_LABELS = {
  pending: "Chờ xác nhận",
  shipping: "Đang giao",
  completed: "Đã hoàn thành",
  cancelled: "Đã hủy",
};
const PAYMENT_LABELS = { COD: "Thanh toán khi nhận hàng", QR: "Chuyển khoản QR" };
const DELIVERY_LABELS = { delivery: "Giao tận nơi", pickup: "Nhận tại cửa hàng" };
const formatDate = (value) =>
  new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));

function OrderCard({ order, onCancelled }) {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const canCancel = order.status === "pending" && order.paymentStatus !== "paid";

  async function cancel() {
    setCancelling(true);
    setCancelError("");
    try {
      const result = await api.cancelMyOrder(order.id);
      onCancelled(result.order);
    } catch (error) {
      setCancelError(error.message);
      setConfirming(false);
    } finally {
      setCancelling(false);
    }
  }
  return (
    <article className="my-order">
      <header className="my-order-head">
        <div>
          <span className="my-order-code">#{order.code}</span>
          <span className="my-order-date">Đặt ngày {formatDate(order.createdAt)}</span>
        </div>
        <span className={`order-status-badge is-${order.status}`}>{STATUS_LABELS[order.status] || order.status}</span>
      </header>
      <ul className="my-order-items">
        {order.items.map((item, index) => (
          <li key={`${item.productId}-${item.storage}-${item.color}-${index}`}>
            <ProductImage name={item.name} source={item.image} alt="" width="72" height="72" loading="lazy" />
            <div>
              <Link to={`/product/${item.productId}`}>{item.name}</Link>
              <span>
                {item.storage} · {item.color}
              </span>
            </div>
            <span className="my-order-qty">
              {item.quantity} × {money(item.price)}
            </span>
          </li>
        ))}
      </ul>
      <footer className="my-order-foot">
        <span>
          {DELIVERY_LABELS[order.deliveryMethod]} · {PAYMENT_LABELS[order.paymentMethod]}
          {order.status !== "cancelled" &&
            (order.paymentStatus === "paid"
              ? " · Đã thanh toán"
              : order.paidAmount > 0
                ? ` · Đã thu ${money(order.paidAmount)} / còn ${money(order.total - order.paidAmount)}`
                : " · Chưa thanh toán")}
        </span>
        <span className="my-order-total">
          {itemCount} sản phẩm · <strong>{money(order.total)}</strong>
        </span>
      </footer>
      {(canCancel || cancelError) && (
        <div className="my-order-actions">
          {cancelError && (
            <p className="my-order-error" role="alert">
              {cancelError}
            </p>
          )}
          {canCancel &&
            (confirming ? (
              <>
                <span>Hủy đơn #{order.code}? Sản phẩm sẽ được hoàn lại kho.</span>
                <button
                  className="button small secondary"
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={cancelling}
                >
                  Giữ đơn
                </button>
                <button className="button small danger-outline" type="button" onClick={cancel} disabled={cancelling}>
                  {cancelling ? "Đang hủy..." : "Xác nhận hủy"}
                </button>
              </>
            ) : (
              <button className="button small secondary" type="button" onClick={() => setConfirming(true)}>
                Hủy đơn
              </button>
            ))}
        </div>
      )}
    </article>
  );
}

export default function MyOrdersPage({ onOpenCart, setToast }) {
  const { user } = useAuth();
  const cartCount = useCartCount();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 0, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPage = useCallback(async (page) => {
    setLoading(true);
    setError("");
    try {
      const result = await api.getMyOrders({ page });
      setOrders((current) => (page === 1 ? result.orders : [...current, ...result.orders]));
      setPagination(result.pagination);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const hasMore = pagination.page < pagination.pages;

  return (
    <div className="account-page">
      <SiteHeader cartCount={cartCount} onOpenCart={onOpenCart} />
      <main className="container my-orders">
        <div className="my-orders-heading">
          <div>
            <span className="hero-label">Tài khoản của {user?.name}</span>
            <h1>Đơn hàng của tôi</h1>
          </div>
          {pagination.total > 0 && <p>{pagination.total} đơn hàng</p>}
        </div>

        {error && (
          <div className="empty-state" role="alert">
            <strong>Không tải được đơn hàng</strong>
            {error}
            <br />
            <button className="button secondary" type="button" onClick={() => loadPage(Math.max(1, pagination.page))}>
              Thử lại
            </button>
          </div>
        )}

        {!error && !loading && orders.length === 0 && (
          <div className="empty-state">
            <strong>Bạn chưa có đơn hàng nào</strong>
            Đơn đặt khi đã đăng nhập sẽ hiển thị tại đây. Đơn đặt trước đó hoặc khi chưa đăng nhập, hãy dùng{" "}
            <Link to="/order-lookup">Tra cứu đơn hàng</Link>.
            <br />
            <Link className="button" to="/">
              Mua sắm ngay
            </Link>
          </div>
        )}

        <div className="my-order-list" aria-busy={loading}>
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onCancelled={(updated) => {
                setOrders((current) => current.map((item) => (item.id === updated.id ? updated : item)));
                setToast?.({ message: `Đã hủy đơn #${updated.code}.` });
              }}
            />
          ))}
          {loading &&
            Array.from({ length: orders.length ? 1 : 3 }, (_, index) => (
              <div className="my-order is-skeleton" key={`skeleton-${index}`} aria-hidden="true" />
            ))}
        </div>

        {hasMore && !loading && !error && (
          <div className="my-orders-more">
            <button className="button secondary" type="button" onClick={() => loadPage(pagination.page + 1)}>
              Xem thêm đơn hàng
            </button>
          </div>
        )}
        {orders.length > 0 && (
          <p className="my-orders-note">
            Không thấy đơn đặt khi chưa đăng nhập? Dùng <Link to="/order-lookup">Tra cứu đơn hàng</Link> với mã đơn và
            số điện thoại.
          </p>
        )}

        <AddressBook />
      </main>
      <Footer />
    </div>
  );
}
