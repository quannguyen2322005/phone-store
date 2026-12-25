import { getAuthToken } from "../utils/authToken.js";

const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const defaultApiUrl = isLocalhost ? "/api" : "https://phone-store-5nz3.onrender.com/api";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || window.PHONE_STORE_API_URL || defaultApiUrl).replace(
  /\/$/,
  "",
);

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  // Body dạng chuỗi là JSON; Blob (ảnh tải lên) giữ Content-Type của chính nó.
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");
  else if (options.body instanceof Blob && options.body.type) headers.set("Content-Type", options.body.type);
  const token = getAuthToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`API trả về dữ liệu không hợp lệ (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    const error = new Error(result.message || `Yêu cầu thất bại (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result;
}

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export const api = {
  get baseUrl() {
    return API_BASE_URL;
  },
  // Ảnh tải lên được phục vụ bởi API (/api/images/...); khi API ở domain khác thì thêm domain đó vào.
  assetUrl(path) {
    if (typeof path !== "string" || !path.startsWith("/api/") || !/^https?:\/\//.test(API_BASE_URL)) return path;
    return `${API_BASE_URL.replace(/\/api$/, "")}${path}`;
  },
  uploadProductImage(blob) {
    return request("/products/images", { method: "POST", body: blob });
  },
  login(email, password) {
    return request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  },
  register(name, email, password) {
    return request("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
  },
  getMe() {
    return request("/auth/me");
  },
  getProducts(params) {
    return request(`/products${queryString(params)}`);
  },
  getProduct(id) {
    return request(`/products/${encodeURIComponent(id)}`);
  },
  checkCart(items) {
    return request("/products/cart-check", { method: "POST", body: JSON.stringify({ items }) });
  },
  createOrder(order) {
    return request("/orders", { method: "POST", body: JSON.stringify(order) });
  },
  getMyOrders(params) {
    return request(`/orders/mine${queryString(params)}`);
  },
  cancelMyOrder(id) {
    return request(`/orders/mine/${encodeURIComponent(id)}/cancel`, { method: "POST" });
  },
  lookupOrder(params) {
    return request(`/orders/lookup${queryString(params)}`);
  },
  getOverview() {
    return request("/admin/overview");
  },
  getBrands() {
    return request("/brands");
  },
  getAddresses() {
    return request("/me/addresses");
  },
  createAddress(body) {
    return request("/me/addresses", { method: "POST", body: JSON.stringify(body) });
  },
  updateAddress(id, body) {
    return request(`/me/addresses/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  },
  deleteAddress(id) {
    return request(`/me/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  getCategories() {
    return request("/categories");
  },
  getAdminReviews(params) {
    return request(`/admin/reviews${queryString(params)}`);
  },
  deleteAdminReview(id) {
    return request(`/admin/reviews/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  sendChatMessage(message, history = []) {
    return request("/chat", { method: "POST", body: JSON.stringify({ message, history }) });
  },
  getProductReviews(id, params) {
    return request(`/products/${encodeURIComponent(id)}/reviews${queryString(params)}`);
  },
  createProductReview(id, body) {
    return request(`/products/${encodeURIComponent(id)}/reviews`, { method: "POST", body: JSON.stringify(body) });
  },
  getStaff() {
    return request("/admin/staff");
  },
  setStaffRole(email, role) {
    return request("/admin/users/role", { method: "PATCH", body: JSON.stringify({ email, role }) });
  },
  getRevenueReport(range) {
    return request(`/admin/revenue${queryString({ range })}`);
  },
  getOrders(params) {
    return request(`/orders${queryString(params)}`);
  },
  updateOrderStatus(id, status) {
    return request(`/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  getOrderPayments(id) {
    return request(`/orders/${encodeURIComponent(id)}/payments`);
  },
  recordOrderPayment(id, body) {
    return request(`/orders/${encodeURIComponent(id)}/payments`, { method: "POST", body: JSON.stringify(body) });
  },
  getOrderEvents(id) {
    return request(`/orders/${encodeURIComponent(id)}/events`);
  },
  updateOrderPaymentStatus(id, paymentStatus) {
    return request(`/orders/${encodeURIComponent(id)}/payment-status`, {
      method: "PATCH",
      body: JSON.stringify({ paymentStatus }),
    });
  },
  createProduct(product) {
    return request("/products", { method: "POST", body: JSON.stringify(product) });
  },
  updateProduct(id, product) {
    return request(`/products/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(product) });
  },
  deleteProduct(id) {
    return request(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  seedProducts() {
    return request("/products/seed", { method: "POST", body: "{}" });
  },
};
