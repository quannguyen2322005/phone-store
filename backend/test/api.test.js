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
  process.env.ORDER_RATE_LIMIT ||= "200";
  // Test không bao giờ gọi Gemini thật.
  process.env.CHAT_AI_ENABLED = "false";

  app = require("../server");
  const connectDatabase = require("../src/config/db");
  await connectDatabase();
  await mongoose.connection.dropDatabase();
  await Promise.all([User.syncIndexes(), Product.syncIndexes(), Order.syncIndexes()]);
  await require("../src/services/catalogService").ensureReferenceData();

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

test("báo cáo doanh thu tính theo ngày hoàn thành và chỉ gồm đơn đã hoàn thành", async () => {
  const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  // Mỗi đơn có đúng một dòng hàng với price × quantity bằng total, như khi đặt hàng thật.
  const orderWith = ({ total, status, createdDays, completedDays = null }) => ({
    customer: { name: "Khách báo cáo", phone: "0901234567" },
    deliveryMethod: "delivery",
    paymentMethod: "COD",
    paymentStatus: "paid",
    items: [
      {
        product: product._id,
        productName: product.name,
        variantId,
        storage: "256GB",
        color: "Đen",
        price: total,
        quantity: 1,
      },
    ],
    subtotal: total,
    total,
    status,
    createdAt: daysAgo(createdDays),
    updatedAt: daysAgo(completedDays ?? createdDays),
    completedAt: completedDays === null ? null : daysAgo(completedDays),
  });
  await Order.collection.insertMany([
    // Đặt từ 3 tháng trước nhưng hoàn thành hôm qua: phải tính vào kỳ 30 ngày.
    orderWith({ total: 4000000, status: "completed", createdDays: 90, completedDays: 1 }),
    orderWith({ total: 5000000, status: "completed", createdDays: 3, completedDays: 1 }),
    orderWith({ total: 3000000, status: "completed", createdDays: 2, completedDays: 2 }),
    orderWith({ total: 9000000, status: "cancelled", createdDays: 1 }),
    // Hoàn thành từ 90 ngày trước: không thuộc kỳ 30 ngày.
    orderWith({ total: 8000000, status: "completed", createdDays: 90, completedDays: 90 }),
  ]);

  const report = await send("/api/admin/revenue?range=30d", { token: adminToken });
  assert.equal(report.response.status, 200);
  assert.equal(report.data.points.length, 30);
  assert.equal(report.data.unit, "day");
  assert.equal(report.data.dateBasis, "completedAt");
  assert.equal(report.data.totals.revenue, 12000000);
  assert.equal(report.data.totals.orders, 3);
  assert.equal(report.data.totals.averageOrderValue, 4000000);
  assert.deepEqual(report.data.byBrand, [{ brand: product.brand, revenue: 12000000, orders: 3 }]);

  const monthly = await send("/api/admin/revenue?range=12m", { token: adminToken });
  assert.equal(monthly.response.status, 200);
  assert.equal(monthly.data.points.length, 12);
  assert.equal(monthly.data.unit, "month");

  const invalid = await send("/api/admin/revenue?range=999y", { token: adminToken });
  assert.equal(invalid.response.status, 400);

  const forbidden = await send("/api/admin/revenue?range=7d", { token: customerToken });
  assert.equal(forbidden.response.status, 403);
});

test("đổi đơn sang hoàn thành thì ghi completedAt một lần", async () => {
  const created = await createOrder(1, customerToken);
  assert.equal(created.response.status, 201);
  const orderId = created.data.order._id;

  const before = await Order.findById(orderId).lean();
  assert.equal(before.completedAt, null);

  const completed = await send(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "completed" },
  });
  assert.equal(completed.response.status, 200);
  const after = await Order.findById(orderId).lean();
  assert.equal(after.status, "completed");
  assert.ok(after.completedAt instanceof Date);

  // Đơn đã hoàn thành không đổi được trạng thái nên completedAt không bị ghi đè.
  const stamp = after.completedAt.getTime();
  await send(`/api/orders/${orderId}/status`, { method: "PATCH", token: adminToken, body: { status: "shipping" } });
  assert.equal((await Order.findById(orderId).lean()).completedAt.getTime(), stamp);
});

test("Admin lọc danh sách đơn theo trạng thái thanh toán", async () => {
  const base = {
    customer: { name: "Khách lọc", phone: "0901234567" },
    deliveryMethod: "delivery",
    status: "pending",
    items: [
      {
        product: product._id,
        productName: product.name,
        variantId,
        storage: "256GB",
        color: "Đen",
        price: 1000000,
        quantity: 1,
      },
    ],
    subtotal: 1000000,
    total: 1000000,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const paidInsert = await Order.collection.insertOne({ ...base, paymentMethod: "QR", paymentStatus: "paid" });
  const unpaidInsert = await Order.collection.insertOne({ ...base, paymentMethod: "QR", paymentStatus: "unpaid" });

  const paid = await send("/api/orders?paymentStatus=paid&limit=100", { token: adminToken });
  assert.equal(paid.response.status, 200);
  assert.ok(paid.data.orders.every((order) => order.paymentStatus === "paid"));
  assert.ok(paid.data.orders.some((order) => String(order._id) === String(paidInsert.insertedId)));
  assert.ok(!paid.data.orders.some((order) => String(order._id) === String(unpaidInsert.insertedId)));

  const unpaid = await send("/api/orders?paymentStatus=unpaid&limit=100", { token: adminToken });
  assert.ok(unpaid.data.orders.every((order) => order.paymentStatus === "unpaid"));
  assert.ok(unpaid.data.orders.some((order) => String(order._id) === String(unpaidInsert.insertedId)));

  // Giá trị không hợp lệ bị bỏ qua, danh sách không bị lọc sai.
  const ignored = await send("/api/orders?paymentStatus=xyz&limit=100", { token: adminToken });
  assert.ok(ignored.data.orders.some((order) => order.paymentStatus === "paid"));
  assert.ok(ignored.data.orders.some((order) => order.paymentStatus === "unpaid"));
});

test("nhân viên xử lý đơn nhưng không xem doanh thu hay quản lý sản phẩm; chỉ Admin cấp quyền", async () => {
  // Khách không xử lý được đơn.
  const customerList = await send("/api/orders", { token: customerToken });
  assert.equal(customerList.response.status, 403);

  // Chỉ Admin cấp quyền nhân viên.
  const notAdmin = await send("/api/admin/users/role", {
    method: "PATCH",
    token: customerToken,
    body: { email: customerEmail, role: "staff" },
  });
  assert.equal(notAdmin.response.status, 403);

  const promoted = await send("/api/admin/users/role", {
    method: "PATCH",
    token: adminToken,
    body: { email: customerEmail, role: "staff" },
  });
  assert.equal(promoted.response.status, 200);
  assert.equal(promoted.data.user.role, "staff");

  // Phiên cũ vẫn dùng được vì vai trò được đọc từ cơ sở dữ liệu ở mỗi request.
  const staffList = await send("/api/orders?limit=5", { token: customerToken });
  assert.equal(staffList.response.status, 200);
  const staffStatus = await send("/api/orders/000000000000000000000000/status", {
    method: "PATCH",
    token: customerToken,
    body: { status: "shipping" },
  });
  assert.equal(staffStatus.response.status, 404);

  const overview = await send("/api/admin/overview", { token: customerToken });
  assert.equal(overview.response.status, 403);
  const revenue = await send("/api/admin/revenue?range=7d", { token: customerToken });
  assert.equal(revenue.response.status, 403);
  const createProduct = await send("/api/products", { method: "POST", token: customerToken, body: {} });
  assert.equal(createProduct.response.status, 403);

  // Không đổi được quyền Admin, email không tồn tại hoặc vai trò sai đều bị từ chối.
  const adminTarget = await send("/api/admin/users/role", {
    method: "PATCH",
    token: adminToken,
    body: { email: adminEmail, role: "staff" },
  });
  assert.equal(adminTarget.response.status, 409);
  const missing = await send("/api/admin/users/role", {
    method: "PATCH",
    token: adminToken,
    body: { email: "khong-co@example.test", role: "staff" },
  });
  assert.equal(missing.response.status, 404);
  const badRole = await send("/api/admin/users/role", {
    method: "PATCH",
    token: adminToken,
    body: { email: customerEmail, role: "admin" },
  });
  assert.equal(badRole.response.status, 400);

  // Gỡ quyền: trở lại khách hàng thì không xử lý đơn được nữa.
  const demoted = await send("/api/admin/users/role", {
    method: "PATCH",
    token: adminToken,
    body: { email: customerEmail, role: "customer" },
  });
  assert.equal(demoted.data.user.role, "customer");
  const afterDemote = await send("/api/orders", { token: customerToken });
  assert.equal(afterDemote.response.status, 403);
});

test("đơn có lịch sử trạng thái, sổ kho và sổ thanh toán; Admin có nhật ký thao tác", async () => {
  // Đơn mới: kho giảm một máy và có dòng sổ kho "sale".
  const created = await createOrder(1, customerToken);
  assert.equal(created.response.status, 201);
  const orderId = created.data.order._id;
  const total = created.data.order.total;

  const shipping = await send(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "shipping" },
  });
  assert.equal(shipping.response.status, 200);
  const completed = await send(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "completed" },
  });
  assert.equal(completed.response.status, 200);

  const events = await send(`/api/orders/${orderId}/events`, { token: adminToken });
  assert.equal(events.response.status, 200);
  assert.deepEqual(
    events.data.events.map((event) => [event.type, event.from, event.to, event.actorRole]),
    [
      ["status", "pending", "shipping", "admin"],
      ["status", "shipping", "completed", "admin"],
    ],
  );

  // Sổ thanh toán: thu một phần, vượt số còn lại bị từ chối, rồi thu đủ thì đơn thành đã thanh toán.
  const partial = await send(`/api/orders/${orderId}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: 2000000, reference: "FT123" },
  });
  assert.equal(partial.response.status, 201);
  assert.equal(partial.data.order.paymentStatus, "unpaid");
  assert.equal(partial.data.confirmedAmount, 2000000);
  const tooMuch = await send(`/api/orders/${orderId}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: total },
  });
  assert.equal(tooMuch.response.status, 400);
  const rest = await send(`/api/orders/${orderId}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: total - 2000000 },
  });
  assert.equal(rest.response.status, 201);
  assert.equal(rest.data.order.paymentStatus, "paid");
  assert.equal(rest.data.confirmedAmount, total);

  // Đánh dấu chưa trả hoàn lại toàn bộ phần đã ghi nhận, sổ không bị xóa.
  const unpaid = await send(`/api/orders/${orderId}/payment-status`, {
    method: "PATCH",
    token: adminToken,
    body: { paymentStatus: "unpaid" },
  });
  assert.equal(unpaid.response.status, 200);
  const ledger = await send(`/api/orders/${orderId}/payments`, { token: adminToken });
  assert.equal(ledger.data.confirmedAmount, 0);
  assert.deepEqual(
    ledger.data.payments.map((payment) => payment.kind),
    ["payment", "payment", "reversal"],
  );

  // Sổ kho: đơn bán trừ một máy.
  const movements = await send(`/api/admin/stock-movements?product=${product._id}`, { token: adminToken });
  assert.equal(movements.response.status, 200);
  assert.ok(movements.data.movements.some((movement) => movement.reason === "sale" && movement.change === -1));

  // Admin tăng tồn kho một máy qua sửa sản phẩm: sổ kho ghi "adjust" và nhật ký ghi thao tác.
  const current = await send(`/api/products/${product._id}`);
  const variants = current.data.product.variants.map((variant) => ({
    _id: variant._id,
    storage: variant.storage,
    color: variant.color,
    colorHex: variant.colorHex,
    price: variant.price,
    originalPrice: variant.originalPrice,
    stock: variant.stock + 1,
    image: variant.image,
  }));
  const edited = await send(`/api/products/${product._id}`, {
    method: "PATCH",
    token: adminToken,
    body: { name: current.data.product.name, brand: "APPLE", variants },
  });
  assert.equal(edited.response.status, 200);
  const afterEdit = await send(`/api/admin/stock-movements?product=${product._id}`, { token: adminToken });
  assert.ok(afterEdit.data.movements.some((movement) => movement.reason === "adjust" && movement.change === 1));
  const logs = await send("/api/admin/audit-logs?targetType=product", { token: adminToken });
  assert.equal(logs.response.status, 200);
  assert.ok(logs.data.logs.some((log) => log.action === "product.update" && log.actorEmail === adminEmail));

  // Hủy đơn chờ xác nhận của khách: kho được hoàn và sổ kho ghi "cancel".
  const second = await createOrder(1, customerToken);
  assert.equal(second.response.status, 201);
  const cancelled = await send(`/api/orders/mine/${second.data.order._id}/cancel`, {
    method: "POST",
    token: customerToken,
  });
  assert.equal(cancelled.response.status, 200);
  const cancelMovements = await send(`/api/admin/stock-movements?product=${product._id}`, { token: adminToken });
  assert.ok(cancelMovements.data.movements.some((movement) => movement.reason === "cancel" && movement.change === 1));
});

test("thương hiệu, danh mục, sổ địa chỉ và đánh giá sản phẩm", async () => {
  // Hãng và danh mục: đọc công khai, thêm mới chỉ Admin; sản phẩm phải dùng hãng có trong danh mục.
  const brands = await send("/api/brands");
  assert.ok(brands.data.brands.some((brand) => brand.code === "APPLE"));
  const addBrandByCustomer = await send("/api/brands", {
    method: "POST",
    token: customerToken,
    body: { code: "NOKIA", label: "Nokia" },
  });
  assert.equal(addBrandByCustomer.response.status, 403);
  const addBrand = await send("/api/brands", {
    method: "POST",
    token: adminToken,
    body: { code: "nokia", label: "Nokia" },
  });
  assert.equal(addBrand.response.status, 201);
  assert.equal(addBrand.data.brand.code, "NOKIA");
  const duplicateBrand = await send("/api/brands", {
    method: "POST",
    token: adminToken,
    body: { code: "NOKIA", label: "Nokia 2" },
  });
  assert.equal(duplicateBrand.response.status, 409);
  const categories = await send("/api/categories");
  assert.ok(categories.data.categories.some((category) => category.name === "Smartphone"));
  const unknownBrand = await send(`/api/products/${product._id}`, {
    method: "PATCH",
    token: adminToken,
    body: { brand: "KHONGCO" },
  });
  assert.equal(unknownBrand.response.status, 400);

  // Sổ địa chỉ: địa chỉ đầu tiên là mặc định; đổi mặc định chuyển sang địa chỉ khác.
  const first = await send("/api/me/addresses", {
    method: "POST",
    token: customerToken,
    body: { recipient: "An", phone: "0901234567", address: "12 Lê Lợi" },
  });
  assert.equal(first.response.status, 201);
  assert.equal(first.data.address.isDefault, true);
  const second = await send("/api/me/addresses", {
    method: "POST",
    token: customerToken,
    body: { label: "Cơ quan", recipient: "An", phone: "0909876543", address: "5 Nguyễn Huệ" },
  });
  assert.equal(second.data.address.isDefault, false);
  const badPhone = await send("/api/me/addresses", {
    method: "POST",
    token: customerToken,
    body: { recipient: "An", phone: "abc", address: "x" },
  });
  assert.equal(badPhone.response.status, 400);
  const makeDefault = await send(`/api/me/addresses/${second.data.address._id}`, {
    method: "PATCH",
    token: customerToken,
    body: { isDefault: true },
  });
  assert.equal(makeDefault.data.address.isDefault, true);
  const list = await send("/api/me/addresses", { token: customerToken });
  assert.equal(list.data.addresses.filter((address) => address.isDefault).length, 1);
  const removeDefault = await send(`/api/me/addresses/${second.data.address._id}`, {
    method: "DELETE",
    token: customerToken,
  });
  assert.equal(removeDefault.response.status, 200);
  const afterDelete = await send("/api/me/addresses", { token: customerToken });
  assert.equal(afterDelete.data.addresses.length, 1);
  assert.equal(afterDelete.data.addresses[0].isDefault, true);
  const guest = await send("/api/me/addresses");
  assert.equal(guest.response.status, 401);

  // Đánh giá: khách có đơn hoàn thành chứa sản phẩm mới được đánh giá, mỗi người một lần.
  const reviewBeforeBuy = await send(`/api/products/${product._id}/reviews`, {
    method: "POST",
    token: customerToken,
    body: { rating: 5 },
  });
  assert.equal(reviewBeforeBuy.response.status, 201);
  const otherCustomer = await send(`/api/products/${product._id}/reviews`, {
    method: "POST",
    token: adminToken,
    body: { rating: 4 },
  });
  assert.equal(otherCustomer.response.status, 403);
  const badRating = await send(`/api/products/${product._id}/reviews`, {
    method: "POST",
    token: customerToken,
    body: { rating: 6 },
  });
  assert.equal(badRating.response.status, 400);
  const duplicate = await send(`/api/products/${product._id}/reviews`, {
    method: "POST",
    token: customerToken,
    body: { rating: 3 },
  });
  assert.equal(duplicate.response.status, 409);
  const reviews = await send(`/api/products/${product._id}/reviews`);
  assert.equal(reviews.response.status, 200);
  assert.deepEqual(reviews.data.summary, { average: 5, count: 1 });
  assert.equal(reviews.data.reviews[0].author, "K*** k*** t***");
});

test("không cho xóa phiên bản đã nằm trong đơn hàng, vì đơn cần _id để hoàn kho", async () => {
  // Đơn cũ đã tham chiếu phiên bản gốc; gửi danh sách phiên bản mới (không có _id cũ) phải bị từ chối.
  const current = await send(`/api/products/${product._id}`);
  const original = current.data.product.variants[0];
  const replaced = await send(`/api/products/${product._id}`, {
    method: "PATCH",
    token: adminToken,
    body: {
      name: current.data.product.name,
      brand: "APPLE",
      variants: [{ storage: "256GB", color: "Trắng", price: 5000000, originalPrice: 5000000, stock: 1 }],
    },
  });
  assert.equal(replaced.response.status, 409);
  const after = await send(`/api/products/${product._id}`);
  assert.ok(after.data.product.variants.some((variant) => String(variant._id) === String(original._id)));
});

test("khách thấy số tiền đã thu của đơn thanh toán một phần", async () => {
  const created = await createOrder(1, customerToken);
  assert.equal(created.response.status, 201);
  const paid = await send(`/api/orders/${created.data.order._id}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: 1000000 },
  });
  assert.equal(paid.response.status, 201);
  const mine = await send("/api/orders/mine?limit=20", { token: customerToken });
  const order = mine.data.orders.find((item) => item.id === String(created.data.order._id));
  assert.equal(order.paidAmount, 1000000);
  assert.equal(order.paymentStatus, "unpaid");
});

test("chatbot trả lời câu hỏi thường gặp, tìm sản phẩm và từ chối tin nhắn rỗng", async () => {
  const greeting = await send("/api/chat", { method: "POST", body: { message: "Xin chào shop" } });
  assert.equal(greeting.response.status, 200);
  assert.match(greeting.data.reply, /QN-Mobiles/);

  const shipping = await send("/api/chat", { method: "POST", body: { message: "phí ship bao nhiêu vậy" } });
  assert.match(shipping.data.reply, /giao tận nơi/);

  // Không dấu vẫn nhận diện được ý định thanh toán.
  const payment = await send("/api/chat", { method: "POST", body: { message: "thanh toan chuyen khoan qr the nao" } });
  assert.match(payment.data.reply, /QR/);

  const cancel = await send("/api/chat", { method: "POST", body: { message: "tôi muốn hủy đơn" } });
  assert.match(cancel.data.reply, /Đơn hàng của tôi/);
  assert.deepEqual(cancel.data.links, [{ label: "Đơn hàng của tôi", to: "/orders" }]);

  const search = await send("/api/chat", { method: "POST", body: { message: "tìm điện thoại kiểm thử" } });
  assert.equal(search.response.status, 200);
  assert.ok(search.data.products.some((item) => item.id === String(product._id)));
  assert.equal(typeof search.data.products[0].price, "number");

  // Hỏi đúng hãng và ngân sách nhưng không có máy nào khớp: trả lời rõ ràng, không rơi vào câu "chưa hiểu".
  const noMatch = await send("/api/chat", { method: "POST", body: { message: "apple dưới 1 triệu" } });
  assert.deepEqual(noMatch.data.products, []);
  assert.match(noMatch.data.reply, /chưa có điện thoại phù hợp/);

  const fallback = await send("/api/chat", { method: "POST", body: { message: "zzqx blorp" } });
  assert.match(fallback.data.reply, /chưa hiểu/);

  const empty = await send("/api/chat", { method: "POST", body: { message: "   " } });
  assert.equal(empty.response.status, 400);
  const tooLong = await send("/api/chat", { method: "POST", body: { message: "a".repeat(501) } });
  assert.equal(tooLong.response.status, 400);
});

test("Admin xem và xóa đánh giá, khách không truy cập được và thao tác xóa được ghi nhật ký", async () => {
  const Review = require("../src/models/Review");
  const AuditLog = require("../src/models/AuditLog");
  // Đánh giá tạo trực tiếp bằng một tài khoản khách khác để không vướng giới hạn một đánh giá mỗi người.
  const reviewer = await User.create({
    name: "Lê Thị Kiểm",
    email: `reviewer-${testId}@example.test`,
    password: `Reviewer-${testId}-Aa1!`,
    role: "customer",
  });
  const review = await Review.create({
    product: product._id,
    user: reviewer._id,
    order: createdOrderId,
    rating: 2,
    comment: "Đánh giá để kiểm thử xóa",
  });

  const denied = await send("/api/admin/reviews", { token: customerToken });
  assert.equal(denied.response.status, 403);

  const list = await send(`/api/admin/reviews?productId=${product._id}`, { token: adminToken });
  assert.equal(list.response.status, 200);
  const listed = list.data.reviews.find((item) => item.id === String(review._id));
  assert.ok(listed, "đánh giá mới phải nằm trong danh sách của Admin");
  // Admin thấy tên đầy đủ, không bị che như ở trang công khai.
  assert.equal(listed.author, "Lê Thị Kiểm");
  assert.equal(listed.product.name, "Điện thoại kiểm thử");

  const removed = await send(`/api/admin/reviews/${review._id}`, { method: "DELETE", token: adminToken });
  assert.equal(removed.response.status, 200);
  assert.equal(await Review.exists({ _id: review._id }), null);
  const again = await send(`/api/admin/reviews/${review._id}`, { method: "DELETE", token: adminToken });
  assert.equal(again.response.status, 404);

  const audit = await AuditLog.findOne({ action: "review.delete", targetId: String(review._id) }).lean();
  assert.ok(audit, "thao tác xóa đánh giá phải được ghi nhật ký");
});

test("Admin xem danh sách tài khoản nhân viên, khách không xem được", async () => {
  const staffUser = await User.create({
    name: "Phạm Nhân Viên",
    email: `staff-list-${testId}@example.test`,
    password: `Staff-${testId}-Aa1!`,
    role: "staff",
  });
  const denied = await send("/api/admin/staff", { token: customerToken });
  assert.equal(denied.response.status, 403);
  const list = await send("/api/admin/staff", { token: adminToken });
  assert.equal(list.response.status, 200);
  const found = list.data.staff.find((item) => item.id === String(staffUser._id));
  assert.ok(found, "tài khoản nhân viên phải có trong danh sách");
  assert.equal(found.email, staffUser.email);
  // Danh sách chỉ gồm nhân viên, không gồm khách hàng hay Admin.
  assert.ok(list.data.staff.every((item) => item.email !== customerEmail && item.email !== adminEmail));
  assert.equal(
    list.data.staff.some((item) => item.password),
    false,
  );
});
