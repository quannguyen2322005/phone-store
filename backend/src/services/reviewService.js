const mongoose = require("mongoose");
const Review = require("../models/Review");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { logAudit } = require("./auditService");
const { httpError } = require("../utils/httpError");

// Che tên người đánh giá: mỗi từ chỉ giữ chữ cái đầu, ví dụ "Nguyễn Tiến Quân" -> "N*** T*** Q***".
function maskAuthorName(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "Khách hàng";
  return words.map((word) => `${[...word][0]}***`).join(" ");
}

async function listReviews(productId, query) {
  if (!(await Product.exists({ _id: productId }))) throw httpError(404, "Không tìm thấy sản phẩm.");
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const productObjectId = new mongoose.Types.ObjectId(productId);
  const [reviews, total, summary] = await Promise.all([
    Review.find({ product: productId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("user", "name")
      .lean(),
    Review.countDocuments({ product: productId }),
    Review.aggregate([
      { $match: { product: productObjectId } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]),
  ]);
  return {
    reviews: reviews.map((review) => ({
      id: String(review._id),
      rating: review.rating,
      comment: review.comment,
      author: maskAuthorName(review.user?.name),
      createdAt: review.createdAt,
    })),
    summary: {
      average: summary[0] ? Math.round(summary[0].average * 10) / 10 : 0,
      count: summary[0]?.count || 0,
    },
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

// Chỉ khách có đơn đã hoàn thành chứa sản phẩm này mới được đánh giá.
async function createReview(userId, productId, body) {
  const rating = Number(body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, "Số sao phải từ 1 đến 5.");
  const comment = typeof body?.comment === "string" ? body.comment.trim() : "";
  if (comment.length > 1000) throw httpError(400, "Nhận xét tối đa 1000 ký tự.");
  if (!(await Product.exists({ _id: productId }))) throw httpError(404, "Không tìm thấy sản phẩm.");

  const order = await Order.findOne({ user: userId, status: "completed", "items.product": productId })
    .sort({ completedAt: -1, createdAt: -1 })
    .select("_id")
    .lean();
  if (!order) throw httpError(403, "Bạn chỉ có thể đánh giá sản phẩm đã mua và nhận hàng.");
  if (await Review.exists({ product: productId, user: userId })) {
    throw httpError(409, "Bạn đã đánh giá sản phẩm này rồi.");
  }
  try {
    const review = await Review.create({ product: productId, user: userId, order: order._id, rating, comment });
    return { review: { id: String(review._id), rating: review.rating, comment: review.comment } };
  } catch (error) {
    if (error?.code === 11000) throw httpError(409, "Bạn đã đánh giá sản phẩm này rồi.");
    throw error;
  }
}

// Admin xem toàn bộ đánh giá (có tên đầy đủ), lọc theo sản phẩm nếu có.
async function listAllReviews(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const filter = mongoose.isValidObjectId(query.productId) ? { product: query.productId } : {};
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("user", "name")
      .populate("product", "name")
      .lean(),
    Review.countDocuments(filter),
  ]);
  return {
    reviews: reviews.map((review) => ({
      id: String(review._id),
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      author: review.user?.name || "Tài khoản đã xóa",
      product: {
        id: review.product ? String(review.product._id) : "",
        name: review.product?.name || "Sản phẩm đã xóa",
      },
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

async function deleteReview(id, actor) {
  const review = await Review.findByIdAndDelete(id);
  if (!review) throw httpError(404, "Không tìm thấy đánh giá.");
  await logAudit({
    actor,
    action: "review.delete",
    targetType: "review",
    targetId: review._id,
    details: { product: String(review.product), rating: review.rating },
  });
  return { message: "Đã xóa đánh giá." };
}

module.exports = { listReviews, createReview, listAllReviews, deleteReview };
