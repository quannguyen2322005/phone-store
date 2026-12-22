const { asyncHandler } = require("../utils/asyncHandler");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

// Đọc Bearer token và trả về người dùng hiện tại, hoặc lý do không xác thực được.
async function resolveUser(req) {
  const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : "";
  if (!token) return { error: "Vui lòng đăng nhập để tiếp tục." };

  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." };
  }
  if (!mongoose.isValidObjectId(claims.sub)) return { error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." };
  const user = await User.findById(claims.sub).select("name email role");
  if (!user) return { error: "Tài khoản không còn tồn tại." };
  return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const { user, error } = await resolveUser(req);
  if (!user) return res.status(401).json({ message: error });
  req.user = user;
  return next();
});

// Gắn req.user nếu token hợp lệ; không có hoặc sai token vẫn tiếp tục như khách vãng lai.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const { user } = await resolveUser(req);
  if (user) req.user = user;
  return next();
});

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ message: "Bạn không có quyền quản trị." });
  return next();
}

// Nhân viên và Admin được xử lý đơn hàng; các việc khác (sản phẩm, doanh thu, tài khoản) chỉ Admin.
function requireStaff(req, res, next) {
  if (!["admin", "staff"].includes(req.user?.role))
    return res.status(403).json({ message: "Bạn không có quyền xử lý đơn hàng." });
  return next();
}

module.exports = { requireAuth, optionalAuth, requireAdmin, requireStaff };
