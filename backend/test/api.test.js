const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { after, before, test } = require("node:test");
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Product = require("../src/models/Product");
const Order = require("../src/models/Order");

let app;
let server;
let baseUrl;
let product;
let customerToken;
let adminToken;
let createdOrderId;
let variantId;
const testId = crypto.randomBytes(5).toString("hex");
const customerEmail = `customer-${testId}@example.test`;
const adminEmail = `admin-${testId}@example.test`;
const customerPassword = `Customer-${testId}-Aa1!`;
const adminPassword = `Admin-${testId}-Aa1!`;

function testDatabaseUri(uri) {
  const match = uri.match(/^(mongodb:\/\/(?:[^/@]+@)?(?:localhost|127\.0\.0\.1)(?::\d+)?)(?:\/[^?]*)?(\?.*)?$/i);
  if (!match) throw new Error("Test API chỉ chạy với MongoDB cục bộ để tránh xóa nhầm dữ liệu từ xa.");
  return `${match[1]}/qn_mobiles_node_test${match[2] || ""}`;
}

async function send(path, { method = "GET", body, token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, data: await response.json() };
}

async function createOrder(quantity, token) {
  return send("/api/orders", {
    method: "POST",
    token,
    body: {
      customer: { name: "Khách kiểm thử", phone: "0901234567", address: "Địa chỉ kiểm thử" },
      items: [{ productId: String(product._id), variantId, quantity }],
      deliveryMethod: "delivery",
      paymentMethod: "COD",
    },
  });
}

before(async () => {
  require("dotenv").config();
  const configuredUri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/phone_store";
  // Database cố định chỉ ở loopback để dropDatabase không thể chạm dữ liệu cửa hàng hoặc MongoDB từ xa.
  process.env.MONGODB_URI = testDatabaseUri(configuredUri);
  process.env.JWT_SECRET ||= crypto.randomBytes(32).toString("hex");

  app = require("../server");
  const connectDatabase = require("../src/config/db");
  await connectDatabase();
  await mongoose.connection.dropDatabase();
  await Promise.all([User.syncIndexes(), Product.syncIndexes(), Order.syncIndexes()]);

  await User.create({ name: "Quản trị kiểm thử", email: adminEmail, password: adminPassword, role: "admin" });
  product = await Product.create({
    name: "Điện thoại kiểm thử",
    brand: "APPLE",
    variants: [{ storage: "128GB", color: "Đen", price: 5000000, originalPrice: 5000000, stock: 5 }],
  });
  variantId = String(product.variants[0]._id);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test("đăng ký, đăng nhập sai và đăng nhập đúng", async () => {
  const registration = await send("/api/auth/register", {
    method: "POST",
    body: { name: "Khách kiểm thử", email: customerEmail, password: customerPassword },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.data.user.email, customerEmail);

  const wrongLogin = await send("/api/auth/login", {
    method: "POST",
    body: { email: customerEmail, password: "Sai-mat-khau" },
  });
  assert.equal(wrongLogin.response.status, 401);
  assert.equal(wrongLogin.data.message, "Email hoặc mật khẩu chưa chính xác.");

  const customerLogin = await send("/api/auth/login", {
    method: "POST",
    body: { email: customerEmail, password: customerPassword },
  });
  assert.equal(customerLogin.response.status, 200);
  customerToken = customerLogin.data.token;

  const adminLogin = await send("/api/auth/login", {
    method: "POST",
    body: { email: adminEmail, password: adminPassword },
  });
  assert.equal(adminLogin.response.status, 200);
  adminToken = adminLogin.data.token;
});

test("khách hàng không có quyền truy cập API quản trị", async () => {
  const result = await send("/api/admin/overview", { token: customerToken });
  assert.equal(result.response.status, 403);
  assert.deepEqual(result.data, { message: "Bạn không có quyền quản trị." });
});

test("tạo đơn trừ đúng số lượng tồn kho", async () => {
  const result = await createOrder(2);
  assert.equal(result.response.status, 201);
  assert.match(result.data.order.code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(result.data.order.total, 10000000);
  createdOrderId = result.data.order._id;

  const updatedProduct = await Product.findById(product._id);
  assert.equal(updatedProduct.stock, 3);
  assert.equal(updatedProduct.variants.id(variantId).stock, 3);
});

test("đơn vượt tồn kho trả 409 và không đổi kho", async () => {
  const result = await createOrder(4);
  assert.equal(result.response.status, 409);
  const updatedProduct = await Product.findById(product._id);
  assert.equal(updatedProduct.stock, 3);
  assert.equal(updatedProduct.variants.id(variantId).stock, 3);
});

test("hủy đơn hoàn kho đúng một lần", async () => {
  const cancel = () =>
    send(`/api/orders/${createdOrderId}/status`, {
      method: "PATCH",
      token: adminToken,
      body: { status: "cancelled" },
    });

  const firstCancellation = await cancel();
  assert.equal(firstCancellation.response.status, 200);
  assert.equal(firstCancellation.data.order.status, "cancelled");
  let updatedProduct = await Product.findById(product._id);
  assert.equal(updatedProduct.stock, 5);
  assert.equal(updatedProduct.variants.id(variantId).stock, 5);

  const repeatedCancellation = await cancel();
  assert.equal(repeatedCancellation.response.status, 200);
  updatedProduct = await Product.findById(product._id);
  assert.equal(updatedProduct.stock, 5);
  assert.equal(updatedProduct.variants.id(variantId).stock, 5);
});

test("public product listing and detail", async () => {
  const listing = await send("/api/products?brand=APPLE");
  assert.equal(listing.response.status, 200);
  assert.equal(listing.data.pagination.total, 1);
  assert.equal(String(listing.data.products[0]._id), String(product._id));

  const detail = await send("/api/products/" + product._id);
  assert.equal(detail.response.status, 200);
  assert.equal(detail.data.product.brand, "APPLE");
  assert.equal(detail.data.product.stock, 5);
});

test("admin-only product creation", async () => {
  const payload = {
    name: "New test product",
    brand: "SAMSUNG",
    variants: [{ storage: "256GB", color: "Black", price: 8000000, originalPrice: 9000000, stock: 3 }],
  };

  const customerAttempt = await send("/api/products", { method: "POST", token: customerToken, body: payload });
  assert.equal(customerAttempt.response.status, 403);

  const adminCreation = await send("/api/products", { method: "POST", token: adminToken, body: payload });
  assert.equal(adminCreation.response.status, 201);
  assert.equal(adminCreation.data.product.name, payload.name);
  assert.equal(adminCreation.data.product.stock, 3);
  assert.equal(adminCreation.data.product.salePrice, 8000000);
});

test("lịch sử đơn chỉ trả đơn của chính tài khoản đặt", async () => {
  const unauthenticated = await send("/api/orders/mine");
  assert.equal(unauthenticated.response.status, 401);

  const ownOrder = await createOrder(1, customerToken);
  assert.equal(ownOrder.response.status, 201);
  const guestOrder = await createOrder(1);
  assert.equal(guestOrder.response.status, 201);
  // Token sai không được chặn việc mua hàng; đơn được tạo như khách vãng lai.
  const invalidTokenOrder = await createOrder(1, "token-khong-hop-le");
  assert.equal(invalidTokenOrder.response.status, 201);
  const adminOrder = await createOrder(1, adminToken);
  assert.equal(adminOrder.response.status, 201);

  const customerHistory = await send("/api/orders/mine", { token: customerToken });
  assert.equal(customerHistory.response.status, 200);
  assert.deepEqual(
    customerHistory.data.orders.map((order) => order.code),
    [ownOrder.data.order.code],
  );
  assert.equal(customerHistory.data.pagination.total, 1);
  assert.equal(customerHistory.data.orders[0].items[0].quantity, 1);
  assert.equal(customerHistory.data.orders[0].items[0].productId, String(product._id));

  const adminHistory = await send("/api/orders/mine", { token: adminToken });
  assert.deepEqual(
    adminHistory.data.orders.map((order) => order.code),
    [adminOrder.data.order.code],
  );

  const [guest, invalid] = await Promise.all([
    Order.findById(guestOrder.data.order._id),
    Order.findById(invalidTokenOrder.data.order._id),
  ]);
  assert.equal(guest.user, null);
  assert.equal(invalid.user, null);
});
