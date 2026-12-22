const crypto = require("crypto");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const OrderEvent = require("../models/OrderEvent");
const Payment = require("../models/Payment");
const StockMovement = require("../models/StockMovement");
const { httpError } = require("../utils/httpError");

const STATUSES = ["pending", "shipping", "completed", "cancelled"];
const PAYMENT_STATUSES = ["unpaid", "paid"];
const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ORDER_CODE_LENGTH = 8;
const ORDER_CODE_ATTEMPTS = 5;

function generateOrderCode() {
  return Array.from(
    { length: ORDER_CODE_LENGTH },
    () => ORDER_CODE_ALPHABET[crypto.randomInt(ORDER_CODE_ALPHABET.length)],
  ).join("");
}

async function createOrderWithCode(orderData) {
  for (let attempt = 0; attempt < ORDER_CODE_ATTEMPTS; attempt += 1) {
    try {
      return await Order.create({ ...orderData, code: generateOrderCode() });
    } catch (error) {
      const codeCollision = error.code === 11000 && (error.keyPattern?.code || error.keyValue?.code);
      if (!codeCollision || attempt === ORDER_CODE_ATTEMPTS - 1) throw error;
    }
  }
  throw new Error("Không thể tạo mã đơn hàng.");
}

async function createOrder(body, userId = null) {
  const { customer, items, deliveryMethod, paymentMethod, note } = body;
  const customerName = typeof customer?.name === "string" ? customer.name.trim() : "";
  const customerPhone = typeof customer?.phone === "string" ? customer.phone.trim() : "";
  const customerEmail = typeof customer?.email === "string" ? customer.email.trim() : "";
  const customerAddress = typeof customer?.address === "string" ? customer.address.trim() : "";
  const phoneDigits = customerPhone.replace(/\D/g, "").length;
  if (
    !customerName ||
    customerName.length > 100 ||
    !/^[+()\d\s.-]{8,20}$/.test(customerPhone) ||
    phoneDigits < 8 ||
    phoneDigits > 15
  ) {
    throw httpError(400, "Vui lòng nhập họ tên và số điện thoại hợp lệ.");
  }
  if (
    (customer?.email != null && typeof customer.email !== "string") ||
    customerEmail.length > 254 ||
    (customer?.address != null && typeof customer.address !== "string") ||
    customerAddress.length > 300
  ) {
    throw httpError(400, "Email hoặc địa chỉ nhận hàng không hợp lệ.");
  }
  if (!["delivery", "pickup"].includes(deliveryMethod) || !["COD", "QR"].includes(paymentMethod)) {
    throw httpError(400, "Phương thức nhận hàng hoặc thanh toán không hợp lệ.");
  }
  if (deliveryMethod === "delivery" && !customerAddress) {
    throw httpError(400, "Vui lòng nhập địa chỉ nhận hàng.");
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    throw httpError(400, "Giỏ hàng không hợp lệ.");
  }

  const requested = new Map();
  for (const item of items) {
    if (!item || typeof item !== "object") throw httpError(400, "Thông tin sản phẩm trong giỏ hàng không hợp lệ.");
    if (!mongoose.isValidObjectId(item.productId) || !mongoose.isValidObjectId(item.variantId)) {
      throw httpError(400, "Sản phẩm hoặc phiên bản không hợp lệ.");
    }
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw httpError(400, "Số lượng mỗi phiên bản phải từ 1 đến 10.");
    }
    const key = `${item.productId}:${item.variantId}`;
    requested.set(key, (requested.get(key) || 0) + quantity);
  }
  for (const quantity of requested.values()) {
    if (quantity > 10) throw httpError(400, "Tổng số lượng mỗi phiên bản không được vượt quá 10.");
  }

  const reserved = [];
  const orderItems = [];
  try {
    for (const [key, quantity] of requested) {
      const [productId, variantId] = key.split(":");
      const product = await Product.findOneAndUpdate(
        {
          _id: productId,
          stock: { $gte: quantity },
          variants: { $elemMatch: { _id: variantId, stock: { $gte: quantity } } },
        },
        { $inc: { stock: -quantity, "variants.$.stock": -quantity } },
        { new: true },
      );
      if (!product)
        throw httpError(409, "Một sản phẩm vừa hết hàng hoặc không đủ số lượng. Vui lòng tải lại giỏ hàng.");
      reserved.push({ productId, variantId, quantity });
      const variant = product.variants.id(variantId);
      orderItems.push({
        product: product._id,
        productName: product.name,
        image: variant.image || product.images[0] || "",
        variantId: variant._id,
        storage: variant.storage,
        color: variant.color,
        price: variant.price,
        quantity,
      });
    }
    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order = await createOrderWithCode({
      user: userId,
      customer: { name: customerName, phone: customerPhone, email: customerEmail, address: customerAddress },
      items: orderItems,
      subtotal,
      total: subtotal,
      deliveryMethod,
      paymentMethod,
      note: typeof note === "string" ? note.trim().slice(0, 500) : "",
    });
    await StockMovement.insertMany(
      reserved.map(({ productId, variantId, quantity }) => ({
        product: productId,
        variantId,
        change: -quantity,
        reason: "sale",
        order: order._id,
      })),
    );
    return { message: "Đặt hàng thành công.", order };
  } catch (error) {
    await Promise.all(
      reserved.map(({ productId, variantId, quantity }) =>
        Product.updateOne(
          { _id: productId, "variants._id": variantId },
          { $inc: { stock: quantity, "variants.$.stock": quantity } },
        ),
      ),
    );
    throw error;
  }
}

async function lookupOrder(query) {
  const { code, phone } = query;
  if (typeof code !== "string" || typeof phone !== "string") {
    throw httpError(400, "Vui lòng nhập mã đơn và số điện thoại.");
  }
  const normalizedCode = code.trim().toUpperCase();
  const phoneDigits = phone.replace(/\D/g, "");
  if (
    !/^[A-Z0-9]{8}$/.test(normalizedCode) ||
    phone.trim().length < 8 ||
    phone.trim().length > 20 ||
    phoneDigits.length < 8 ||
    phoneDigits.length > 15
  ) {
    throw httpError(400, "Mã đơn hoặc số điện thoại không hợp lệ.");
  }
  const phonePattern = new RegExp(`^${phoneDigits.split("").join("\\D*")}$`);
  const order = await Order.findOne({
    $and: [
      { "customer.phone": phonePattern },
      {
        $or: [
          { code: normalizedCode },
          { $expr: { $eq: [{ $toUpper: { $substrCP: [{ $toString: "$_id" }, 16, 8] } }, normalizedCode] } },
        ],
      },
    ],
  })
    .select(
      "code createdAt status paymentStatus paymentMethod deliveryMethod items.productName items.storage items.color items.quantity items.price total customer.name customer.phone customer.address",
    )
    .lean();
  if (!order) throw httpError(404, "Không tìm thấy đơn hàng với thông tin này.");

  const maskText = (value) => (value ? `${Array.from(value.trim())[0]}•••` : "");
  return {
    order: {
      code: order.code || String(order._id).slice(-8).toUpperCase(),
      createdAt: order.createdAt,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      deliveryMethod: order.deliveryMethod,
      items: order.items.map((item) => ({
        name: item.productName,
        storage: item.storage,
        color: item.color,
        quantity: item.quantity,
        price: item.price,
      })),
      total: order.total,
      customer: {
        name: maskText(order.customer.name),
        phone: `••••••${order.customer.phone.replace(/\D/g, "").slice(-3)}`,
        address: maskText(order.customer.address),
      },
    },
  };
}

const MY_ORDER_FIELDS =
  "code createdAt status paymentStatus paymentMethod deliveryMethod items.product items.productName items.image items.storage items.color items.quantity items.price total customer.name customer.phone customer.address";

// Đơn hàng của chính tài khoản đang đăng nhập, mới nhất trước.
async function listMyOrders(userId, query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(20, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const filter = { user: userId };
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select(MY_ORDER_FIELDS)
      .lean(),
    Order.countDocuments(filter),
  ]);
  // Số tiền đã ghi nhận của từng đơn, để khách thấy đơn thanh toán một phần.
  const paidRows = await Payment.aggregate([
    { $match: { order: { $in: orders.map((order) => order._id) } } },
    { $group: { _id: "$order", paid: { $sum: "$amount" } } },
  ]);
  const paidByOrder = new Map(paidRows.map((row) => [String(row._id), row.paid]));
  return {
    orders: orders.map((order) => ({ ...toMyOrder(order), paidAmount: paidByOrder.get(String(order._id)) || 0 })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

// Khách tự hủy đơn của mình khi đơn còn chờ xác nhận và chưa thanh toán; hoàn kho như khi Admin hủy.
async function cancelMyOrder(userId, id) {
  const order = await Order.findOne({ _id: id, user: userId }).select("status paymentStatus").lean();
  if (!order) throw httpError(404, "Không tìm thấy đơn hàng.");
  if (order.status === "cancelled") throw httpError(409, "Đơn hàng đã được hủy trước đó.");
  if (order.paymentStatus === "paid") {
    throw httpError(409, "Đơn đã thanh toán. Vui lòng liên hệ hotline để được hỗ trợ hủy và hoàn tiền.");
  }
  if ((await confirmedPaidAmount(id)) > 0) {
    throw httpError(
      409,
      "Đơn đã có khoản thanh toán được ghi nhận. Vui lòng liên hệ hotline để được hỗ trợ hoàn tiền.",
    );
  }
  await updateStatus(id, "cancelled", { requireStatus: "pending", actor: { id: userId, role: "customer" } });
  const updated = await Order.findById(id).select(MY_ORDER_FIELDS).lean();
  return { message: "Đã hủy đơn hàng.", order: toMyOrder(updated) };
}

function toMyOrder(order) {
  return {
    id: String(order._id),
    code: order.code || String(order._id).slice(-8).toUpperCase(),
    createdAt: order.createdAt,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    deliveryMethod: order.deliveryMethod,
    items: order.items.map((item) => ({
      productId: String(item.product),
      name: item.productName,
      image: item.image,
      storage: item.storage,
      color: item.color,
      quantity: item.quantity,
      price: item.price,
    })),
    total: order.total,
    customer: order.customer,
  };
}

async function listOrders(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const filter = {};
  if (STATUSES.includes(query.status)) filter.status = query.status;
  if (PAYMENT_STATUSES.includes(query.paymentStatus)) filter.paymentStatus = query.paymentStatus;
  if (query.q !== undefined && typeof query.q !== "string") {
    throw httpError(400, "Từ khóa tìm kiếm đơn hàng không hợp lệ.");
  }
  if (query.q?.length > 100) throw httpError(400, "Từ khóa tìm kiếm tối đa 100 ký tự.");
  const search = query.q?.trim();
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { "customer.name": new RegExp(escapedSearch, "i") },
      { "customer.phone": new RegExp(escapedSearch, "i") },
    ];
  }
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  return { orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

// Tổng tiền đã ghi nhận (thanh toán trừ hoàn lại) của một đơn.
async function confirmedPaidAmount(orderId) {
  const [row] = await Payment.aggregate([
    { $match: { order: new mongoose.Types.ObjectId(String(orderId)) } },
    { $group: { _id: null, sum: { $sum: "$amount" } } },
  ]);
  return row?.sum || 0;
}

async function recordOrderEvent({ order, actor, type, from, to }) {
  await OrderEvent.create({
    order: order._id || order,
    actor: actor?.id || null,
    actorRole: actor?.role || "system",
    type,
    from,
    to,
  });
}

async function updatePaymentStatus(id, paymentStatus, actor) {
  if (!["unpaid", "paid"].includes(paymentStatus)) throw httpError(400, "Trạng thái thanh toán không hợp lệ.");
  const previous = await Order.findOneAndUpdate(
    { _id: id, status: { $ne: "cancelled" } },
    { $set: { paymentStatus } },
    { new: false, runValidators: true },
  );
  if (!previous) {
    if (await Order.exists({ _id: id })) throw httpError(409, "Không thể đổi thanh toán cho đơn đã hủy.");
    throw httpError(404, "Không tìm thấy đơn hàng.");
  }
  // Sổ thanh toán chỉ ghi thêm: đánh dấu đã trả thì ghi phần còn thiếu; đánh dấu chưa trả thì hoàn lại phần đã ghi.
  const confirmed = await confirmedPaidAmount(id);
  if (paymentStatus === "paid") {
    const remaining = previous.total - confirmed;
    if (remaining > 0) {
      await Payment.create({
        order: id,
        kind: "payment",
        amount: remaining,
        method: previous.paymentMethod,
        recordedBy: actor?.id || null,
      });
    }
  } else if (confirmed > 0) {
    await Payment.create({
      order: id,
      kind: "reversal",
      amount: -confirmed,
      method: previous.paymentMethod,
      recordedBy: actor?.id || null,
    });
  }
  if (previous.paymentStatus !== paymentStatus) {
    await recordOrderEvent({
      order: previous,
      actor,
      type: "payment",
      from: previous.paymentStatus,
      to: paymentStatus,
    });
  }
  return { order: await Order.findById(id) };
}

async function recordPayment(id, body, actor) {
  const amount = Number(body?.amount);
  if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000_000) {
    throw httpError(400, "Số tiền ghi nhận phải là số nguyên dương.");
  }
  const reference = typeof body?.reference === "string" ? body.reference.trim() : "";
  if (reference.length > 100) throw httpError(400, "Mã tham chiếu tối đa 100 ký tự.");
  const order = await Order.findById(id);
  if (!order) throw httpError(404, "Không tìm thấy đơn hàng.");
  if (order.status === "cancelled") throw httpError(409, "Không thể ghi nhận thanh toán cho đơn đã hủy.");
  const confirmed = await confirmedPaidAmount(id);
  const remaining = order.total - confirmed;
  if (amount > remaining) {
    throw httpError(400, `Số tiền vượt quá số còn phải thu (${remaining.toLocaleString("vi-VN")}đ).`);
  }
  await Payment.create({
    order: id,
    kind: "payment",
    amount,
    method: order.paymentMethod,
    reference,
    recordedBy: actor?.id || null,
  });
  const nextStatus = confirmed + amount >= order.total ? "paid" : "unpaid";
  if (order.paymentStatus !== nextStatus) {
    await Order.updateOne({ _id: id }, { $set: { paymentStatus: nextStatus } });
    await recordOrderEvent({ order, actor, type: "payment", from: order.paymentStatus, to: nextStatus });
  }
  return { order: await Order.findById(id), ...(await listPayments(id)) };
}

async function listPayments(id) {
  if (!(await Order.exists({ _id: id }))) throw httpError(404, "Không tìm thấy đơn hàng.");
  const payments = await Payment.find({ order: id }).sort({ createdAt: 1 }).lean();
  const confirmedAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);
  return { payments, confirmedAmount };
}

async function listOrderEvents(id) {
  if (!(await Order.exists({ _id: id }))) throw httpError(404, "Không tìm thấy đơn hàng.");
  const events = await OrderEvent.find({ order: id }).sort({ createdAt: 1 }).lean();
  return { events };
}

// requireStatus: chỉ đổi khi đơn đang ở đúng trạng thái này (kiểm tra cả lúc ghi để tránh tranh chấp).
async function updateStatus(id, status, { requireStatus, actor } = {}) {
  if (!STATUSES.includes(status)) throw httpError(400, "Trạng thái đơn hàng không hợp lệ.");
  const order = await Order.findById(id);
  if (!order) throw httpError(404, "Không tìm thấy đơn hàng.");
  if (requireStatus && order.status !== requireStatus) {
    throw httpError(409, "Đơn hàng đã được cửa hàng xử lý nên không thể hủy. Vui lòng liên hệ hotline.");
  }
  if (order.status === "cancelled" && status !== "cancelled") throw httpError(409, "Đơn đã hủy không thể mở lại.");
  if (order.status === "completed" && status !== "completed") {
    throw httpError(409, "Đơn đã hoàn thành không thể đổi trạng thái hoặc hoàn kho.");
  }
  if (order.status === status) return { order };
  if (status === "cancelled" && (await confirmedPaidAmount(order._id)) > 0) {
    throw httpError(409, "Đơn đã có khoản thanh toán được ghi nhận. Hãy hoàn tiền trước khi hủy đơn.");
  }

  const previousStatus = order.status;
  if (status === "cancelled") {
    const productIds = [...new Set(order.items.map((item) => String(item.product)))];
    const products = await Product.find({ _id: { $in: productIds } }).select("_id variants._id");
    const productMap = new Map(products.map((product) => [String(product._id), product]));
    const missingItem = order.items.find((item) => !productMap.get(String(item.product))?.variants.id(item.variantId));
    if (missingItem) {
      throw httpError(409, `Không thể hoàn kho cho sản phẩm ${missingItem.productName}; cần kiểm tra dữ liệu kho.`);
    }
  }

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: previousStatus },
    { $set: status === "completed" ? { status, completedAt: new Date() } : { status } },
    { new: false },
  );
  if (!claimed) {
    if (requireStatus)
      throw httpError(409, "Đơn hàng đã được cửa hàng xử lý nên không thể hủy. Vui lòng liên hệ hotline.");
    throw httpError(409, "Đơn hàng vừa được cập nhật bởi người khác. Vui lòng tải lại danh sách.");
  }

  if (status === "cancelled") {
    const restoredItems = [];
    try {
      for (const item of claimed.items) {
        const restored = await Product.updateOne(
          { _id: item.product, "variants._id": item.variantId },
          { $inc: { stock: item.quantity, "variants.$.stock": item.quantity } },
        );
        if (!restored.matchedCount) {
          throw httpError(409, `Không thể hoàn kho cho sản phẩm ${item.productName}; cần kiểm tra dữ liệu kho.`);
        }
        restoredItems.push(item);
      }
      await StockMovement.insertMany(
        restoredItems.map((item) => ({
          product: item.product,
          variantId: item.variantId,
          change: item.quantity,
          reason: "cancel",
          order: order._id,
        })),
      );
    } catch (error) {
      await Promise.all(
        restoredItems.map((item) =>
          Product.updateOne(
            { _id: item.product, "variants._id": item.variantId },
            { $inc: { stock: -item.quantity, "variants.$.stock": -item.quantity } },
          ),
        ),
      );
      await Order.updateOne({ _id: order._id }, { $set: { status: previousStatus } });
      throw error;
    }
  }
  await recordOrderEvent({ order, actor, type: "status", from: previousStatus, to: status });
  return { order: await Order.findById(order._id) };
}

module.exports = {
  listOrderEvents,
  listPayments,
  recordPayment,
  generateOrderCode,
  createOrder,
  lookupOrder,
  listOrders,
  listMyOrders,
  cancelMyOrder,
  updatePaymentStatus,
  updateStatus,
};
