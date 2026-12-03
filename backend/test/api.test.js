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

// PNG 1x1 hợp lệ.
const PNG_PIXEL = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082",
  "hex",
);

async function uploadImage(body, { token, contentType = "image/png" } = {}) {
  const response = await fetch(`${baseUrl}/api/products/images`, {
    method: "POST",
    headers: { "Content-Type": contentType, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body,
  });
  return { response, data: await response.json() };
}

test("chỉ Admin tải được ảnh hợp lệ và ảnh được phục vụ lại đúng nội dung", async () => {
  const guest = await uploadImage(PNG_PIXEL);
  assert.equal(guest.response.status, 401);
  const customer = await uploadImage(PNG_PIXEL, { token: customerToken });
  assert.equal(customer.response.status, 403);

  const fakePng = await uploadImage(Buffer.from("<svg onload=alert(1)></svg>"), { token: adminToken });
  assert.equal(fakePng.response.status, 415);
  const svg = await uploadImage(Buffer.from("<svg></svg>"), { token: adminToken, contentType: "image/svg+xml" });
  assert.equal(svg.response.status, 415);
  const tooLarge = await uploadImage(Buffer.concat([PNG_PIXEL, Buffer.alloc(2 * 1024 * 1024)]), {
    token: adminToken,
  });
  assert.equal(tooLarge.response.status, 413);
  assert.equal(tooLarge.data.message, "Ảnh vượt quá 2MB.");

  const uploaded = await uploadImage(PNG_PIXEL, { token: adminToken });
  assert.equal(uploaded.response.status, 201);
  assert.match(uploaded.data.url, /^\/api\/images\/[a-f0-9]{24}$/);

  const served = await fetch(`${baseUrl}${uploaded.data.url}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("content-type"), "image/png");
  assert.match(served.headers.get("cache-control"), /immutable/);
  assert.equal(served.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), PNG_PIXEL);

  const missing = await fetch(`${baseUrl}/api/images/${new mongoose.Types.ObjectId()}`);
  assert.equal(missing.status, 404);
});

test("gỡ ảnh khỏi sản phẩm hoặc xóa sản phẩm thì xóa ảnh không còn dùng", async () => {
  const ImageAsset = require("../src/models/ImageAsset");
  const [first, second] = await Promise.all([
    uploadImage(PNG_PIXEL, { token: adminToken }),
    uploadImage(PNG_PIXEL, { token: adminToken }),
  ]);
  const created = await send("/api/products", {
    method: "POST",
    token: adminToken,
    body: {
      name: "Sản phẩm có ảnh tải lên",
      brand: "XIAOMI",
      images: [first.data.url, second.data.url],
      variants: [{ storage: "128GB", color: "Đen", price: 1000000, originalPrice: 1000000, stock: 1 }],
    },
  });
  assert.equal(created.response.status, 201);
  const productId = created.data.product._id;
  const idOf = (url) => url.split("/").pop();

  const updated = await send(`/api/products/${productId}`, {
    method: "PATCH",
    token: adminToken,
    body: { images: [second.data.url] },
  });
  assert.equal(updated.response.status, 200);
  assert.equal(await ImageAsset.exists({ _id: idOf(first.data.url) }), null);
  assert.ok(await ImageAsset.exists({ _id: idOf(second.data.url) }));

  const removed = await send(`/api/products/${productId}`, { method: "DELETE", token: adminToken });
  assert.equal(removed.response.status, 200);
  assert.equal(await ImageAsset.exists({ _id: idOf(second.data.url) }), null);
});

test("tải ảnh mới thì dọn ảnh mồ côi quá 24 giờ, giữ ảnh đang dùng và ảnh mới", async () => {
  const ImageAsset = require("../src/models/ImageAsset");
  const old = new Date(Date.now() - 25 * 60 * 60 * 1000);
  const makeAsset = async (createdAt) => {
    const asset = await ImageAsset.create({ data: PNG_PIXEL, contentType: "image/png", size: PNG_PIXEL.length });
    if (createdAt) await ImageAsset.collection.updateOne({ _id: asset._id }, { $set: { createdAt } });
    return asset;
  };
  const oldOrphan = await makeAsset(old);
  const oldUsed = await makeAsset(old);
  const freshOrphan = await makeAsset();
  await Product.create({
    name: "Sản phẩm giữ ảnh cũ",
    brand: "OPPO",
    images: [`/api/images/${oldUsed.id}`],
    variants: [{ storage: "128GB", color: "Đen", price: 1000000, originalPrice: 1000000, stock: 1 }],
  });

  const uploaded = await uploadImage(PNG_PIXEL, { token: adminToken });
  assert.equal(uploaded.response.status, 201);
  assert.equal(await ImageAsset.exists({ _id: oldOrphan._id }), null);
  assert.ok(await ImageAsset.exists({ _id: oldUsed._id }));
  assert.ok(await ImageAsset.exists({ _id: freshOrphan._id }));
});

test("khách tự hủy đơn chờ xác nhận của mình và kho được hoàn đúng một lần", async () => {
  const stockOf = async () => (await Product.findById(product._id)).variants.id(variantId).stock;
  const cancelMine = (orderId, token) => send(`/api/orders/mine/${orderId}/cancel`, { method: "POST", token });

  // Các test trước đã dùng gần hết tồn kho của sản phẩm kiểm thử; bổ sung đủ cho 3 đơn.
  await Product.updateOne(
    { _id: product._id, "variants._id": variantId },
    { $inc: { stock: 5, "variants.$.stock": 5 } },
  );
  const before = await stockOf();
  const own = await createOrder(1, customerToken);
  assert.equal(own.response.status, 201);
  assert.equal(await stockOf(), before - 1);

  assert.equal((await cancelMine(own.data.order._id)).response.status, 401);
  // Tài khoản khác không thấy đơn này.
  assert.equal((await cancelMine(own.data.order._id, adminToken)).response.status, 404);

  const cancelled = await cancelMine(own.data.order._id, customerToken);
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.data.order.status, "cancelled");
  assert.equal(await stockOf(), before);

  const again = await cancelMine(own.data.order._id, customerToken);
  assert.equal(again.response.status, 409);
  assert.equal(await stockOf(), before);

  const shipping = await createOrder(1, customerToken);
  await send(`/api/orders/${shipping.data.order._id}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "shipping" },
  });
  const shippingCancel = await cancelMine(shipping.data.order._id, customerToken);
  assert.equal(shippingCancel.response.status, 409);
  assert.equal((await Order.findById(shipping.data.order._id)).status, "shipping");

  const paid = await createOrder(1, customerToken);
  await send(`/api/orders/${paid.data.order._id}/payment-status`, {
    method: "PATCH",
    token: adminToken,
    body: { paymentStatus: "paid" },
  });
  const paidCancel = await cancelMine(paid.data.order._id, customerToken);
  assert.equal(paidCancel.response.status, 409);
  assert.equal((await Order.findById(paid.data.order._id)).status, "pending");
});

test("tên sản phẩm không được trùng (không phân biệt hoa thường) và lỗi validation trả tiếng Việt", async () => {
  const payload = (name, extra = {}) => ({
    name,
    brand: "VIVO",
    variants: [{ storage: "128GB", color: "Xanh", price: 2000000, originalPrice: 2000000, stock: 1 }],
    ...extra,
  });
  const first = await send("/api/products", { method: "POST", token: adminToken, body: payload("Vivo Kiểm Thử") });
  assert.equal(first.response.status, 201);
  const duplicate = await send("/api/products", { method: "POST", token: adminToken, body: payload("vivo kiểm thử") });
  assert.equal(duplicate.response.status, 409);
  assert.equal(duplicate.data.message, "Tên điện thoại này đã có trong cửa hàng.");

  const other = await send("/api/products", { method: "POST", token: adminToken, body: payload("Vivo Khác") });
  const renamed = await send(`/api/products/${other.data.product._id}`, {
    method: "PATCH",
    token: adminToken,
    body: { name: "VIVO KIỂM THỬ" },
  });
  assert.equal(renamed.response.status, 409);

  const tooLong = await send("/api/products", {
    method: "POST",
    token: adminToken,
    body: payload("Vivo Mô Tả Dài", { description: "a".repeat(5001) }),
  });
  assert.equal(tooLong.response.status, 400);
  assert.equal(tooLong.data.message, "Mô tả tối đa 5000 ký tự.");
});

test("script bảo trì chỉ báo cáo khi chạy thử, rồi gỡ Admin cũ và cấp mã đơn khi áp dụng", async () => {
  const { runMaintenance } = require("../src/maintenance/dbMaintenance");
  const oldAdmin = await User.create({
    name: "Admin cũ",
    email: `old-admin-${testId}@example.test`,
    password: `Old-${testId}-Aa1!`,
    role: "admin",
  });
  const { insertedId: legacyOrderId } = await Order.collection.insertOne({
    customer: { name: "Khách cũ", phone: "0900000000", email: "", address: "" },
    items: [],
    subtotal: 0,
    total: 0,
    deliveryMethod: "pickup",
    paymentMethod: "COD",
    paymentStatus: "unpaid",
    status: "pending",
    createdAt: new Date(),
  });

  // Không có ADMIN_EMAIL hợp lệ thì không đụng tới quyền Admin.
  const noEmail = await runMaintenance({ apply: false, adminEmail: "" });
  assert.ok(noEmail.staleAdminsSkipped);
  assert.equal(noEmail.staleAdmins.length, 0);

  const dryRun = await runMaintenance({ apply: false, adminEmail });
  assert.equal(dryRun.applied, null);
  assert.equal(dryRun.staleAdmins.length, 1);
  assert.ok(dryRun.ordersWithoutCode >= 1);
  assert.deepEqual(dryRun.invalidProducts, []);
  assert.deepEqual(dryRun.duplicateNames, []);
  assert.equal((await User.findById(oldAdmin._id)).role, "admin");
  assert.equal((await Order.collection.findOne({ _id: legacyOrderId })).code, undefined);

  const applied = await runMaintenance({ apply: true, adminEmail });
  assert.equal(applied.applied.demoted, 1);
  assert.ok(applied.applied.codesAssigned >= 1);
  assert.equal((await User.findById(oldAdmin._id)).role, "customer");
  assert.equal((await User.findOne({ email: adminEmail })).role, "admin");
  assert.match((await Order.collection.findOne({ _id: legacyOrderId })).code, /^[A-HJ-NP-Z2-9]{8}$/);

  // Chạy lại không còn gì để sửa.
  const again = await runMaintenance({ apply: false, adminEmail });
  assert.equal(again.staleAdmins.length, 0);
  assert.equal(again.ordersWithoutCode, 0);
  assert.deepEqual(again.indexChanges, {});
});
