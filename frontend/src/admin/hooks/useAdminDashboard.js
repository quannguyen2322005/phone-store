import { useCallback, useEffect, useState } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { PAGE_SIZE, notify } from "../data.js";

export function useAdminDashboard() {
  const { token, user, logout } = useAuth();
  const isAdmin = user?.role === "admin";
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [tab, setTab] = useState(isAdmin ? "products" : "orders");
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");
  const [productBrand, setProductBrand] = useState(null);
  const [debouncedProductSearch] = useDebouncedValue(productSearch, 400);
  const [productTotal, setProductTotal] = useState(0);
  const [productPage, setProductPage] = useState(1);
  const [productPages, setProductPages] = useState(1);
  const [orders, setOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [orderPayment, setOrderPayment] = useState("");
  const [debouncedOrderSearch] = useDebouncedValue(orderSearch, 400);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderPage, setOrderPage] = useState(1);
  const [orderPages, setOrderPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modalProduct, setModalProduct] = useState(undefined); // undefined: đóng, null: thêm mới, object: sửa
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, message, label, onConfirm }

  const handleLogout = useCallback(() => {
    logout();
    setOverview(null);
    setSelectedOrder(null);
  }, [logout]);

  const reportError = useCallback(
    (requestError) => {
      if (requestError.status === 401) handleLogout();
      notify(requestError.message, true);
    },
    [handleLogout],
  );

  const refreshOverview = useCallback(async () => {
    // Tổng quan và doanh thu chỉ dành cho Admin.
    if (!isAdmin) return;
    setOverviewLoading(true);
    try {
      setOverview(await api.getOverview());
    } catch (requestError) {
      reportError(requestError);
    } finally {
      setOverviewLoading(false);
    }
  }, [isAdmin, reportError]);

  const loadProducts = useCallback(
    async (page) => {
      setLoading(true);
      setError("");
      try {
        const result = await api.getProducts({
          page,
          limit: PAGE_SIZE,
          sort: "newest",
          search: debouncedProductSearch,
          brand: productBrand,
        });
        const pages = result.pagination?.pages || 1;
        setProductTotal(result.pagination?.total || 0);
        setProductPages(pages);
        if (page > pages) {
          setProductPage(pages);
          return;
        }
        setProducts(result.products || []);
      } catch (requestError) {
        setError(requestError.message);
        reportError(requestError);
      } finally {
        setLoading(false);
      }
    },
    [debouncedProductSearch, productBrand, reportError],
  );

  const loadOrders = useCallback(
    async (page) => {
      setLoading(true);
      setError("");
      try {
        const result = await api.getOrders({
          page,
          limit: PAGE_SIZE,
          status: orderStatus,
          paymentStatus: orderPayment,
          q: debouncedOrderSearch,
        });
        const pages = result.pagination?.pages || 1;
        setOrderTotal(result.pagination?.total || 0);
        setOrderPages(pages);
        if (page > pages) {
          setOrderPage(pages);
          return;
        }
        setOrders(result.orders || []);
      } catch (requestError) {
        setError(requestError.message);
        reportError(requestError);
      } finally {
        setLoading(false);
      }
    },
    [debouncedOrderSearch, orderStatus, orderPayment, reportError],
  );

  // Chỉ đăng xuất khi backend từ chối phiên; lỗi mạng tạm thời không làm mất phiên đang dùng.
  useEffect(() => {
    if (!token) return;
    refreshOverview();
  }, [token, refreshOverview]);
  // Nhân viên không quản lý sản phẩm nên luôn ở tab Đơn hàng.
  useEffect(() => {
    if (!isAdmin && tab === "products") setTab("orders");
  }, [isAdmin, tab]);
  useEffect(() => {
    if (token && isAdmin && tab === "products") loadProducts(productPage);
  }, [token, isAdmin, tab, productPage, loadProducts]);
  useEffect(() => {
    if (token && tab === "orders") loadOrders(orderPage);
  }, [token, tab, orderPage, loadOrders]);

  const reload = () =>
    Promise.all([tab === "products" ? loadProducts(productPage) : loadOrders(orderPage), refreshOverview()]);

  async function saveProduct(payload, id) {
    setSaving(true);
    try {
      if (id) await api.updateProduct(id, payload);
      else await api.createProduct(payload);
      setModalProduct(undefined);
      notify(id ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm.");
      await reload();
    } catch (requestError) {
      reportError(requestError);
    } finally {
      setSaving(false);
    }
  }
  function askRemoveProduct(product) {
    setConfirm({
      title: "Xóa sản phẩm",
      label: "Xóa",
      message: `Xóa sản phẩm "${product.name}"? Không thể hoàn tác.`,
      onConfirm: async () => {
        try {
          await api.deleteProduct(product._id);
          notify("Đã xóa sản phẩm.");
          await reload();
        } catch (requestError) {
          reportError(requestError);
        }
      },
    });
  }
  async function seedProducts() {
    try {
      const result = await api.seedProducts();
      notify(result.message);
      await reload();
    } catch (requestError) {
      reportError(requestError);
    }
  }
  async function applyOrderStatus(id, status) {
    try {
      const result = await api.updateOrderStatus(id, status);
      setSelectedOrder(result.order);
      notify("Đã cập nhật trạng thái đơn hàng.");
    } catch (requestError) {
      reportError(requestError);
      return;
    }
    await Promise.all([loadOrders(orderPage), refreshOverview()]);
  }
  async function applyPaymentStatus(id, paymentStatus) {
    try {
      const result = await api.updateOrderPaymentStatus(id, paymentStatus);
      setSelectedOrder(result.order);
      notify(paymentStatus === "paid" ? "Đã đánh dấu đơn thanh toán." : "Đã cập nhật đơn chưa thanh toán.");
    } catch (requestError) {
      reportError(requestError);
      return;
    }
    await loadOrders(orderPage);
  }
  // Sau khi ghi nhận khoản thu: cập nhật đơn đang mở, danh sách đơn và tổng quan.
  function applyRecordedPayment(updatedOrder) {
    setSelectedOrder(updatedOrder);
    loadOrders(orderPage);
    refreshOverview();
  }
  async function openLowStockProduct(id) {
    try {
      const result = await api.getProduct(id);
      setModalProduct(result.product);
    } catch (requestError) {
      reportError(requestError);
    }
  }
  function changeOrderStatus(order, status) {
    if (!status || status === order.status) return;
    if (status === "cancelled") {
      setConfirm({
        title: "Hủy đơn hàng",
        label: "Hủy đơn",
        message: `Hủy đơn #${order._id.slice(-8).toUpperCase()}? Số lượng trong đơn sẽ được cộng lại vào kho và không thể mở lại đơn.`,
        onConfirm: () => applyOrderStatus(order._id, status),
      });
      return;
    }
    applyOrderStatus(order._id, status);
  }

  return {
    token,
    overview,
    overviewLoading,
    isAdmin,
    tab,
    setTab,
    products,
    productSearch,
    setProductSearch,
    productBrand,
    setProductBrand,
    productTotal,
    productPage,
    setProductPage,
    productPages,
    orders,
    orderSearch,
    setOrderSearch,
    orderStatus,
    setOrderStatus,
    orderPayment,
    setOrderPayment,
    orderTotal,
    orderPage,
    setOrderPage,
    orderPages,
    loading,
    error,
    setError,
    modalProduct,
    setModalProduct,
    selectedOrder,
    setSelectedOrder,
    saving,
    confirm,
    setConfirm,
    handleLogout,
    reload,
    saveProduct,
    askRemoveProduct,
    seedProducts,
    applyPaymentStatus,
    applyRecordedPayment,
    changeOrderStatus,
    openLowStockProduct,
  };
}
