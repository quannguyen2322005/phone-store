function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  // Lỗi validation của Mongoose: trả thông báo của trường đầu tiên (đã viết bằng tiếng Việt trong schema).
  if (error.name === "ValidationError") {
    const firstFieldError = error.errors && Object.values(error.errors)[0];
    return res.status(400).json({ message: firstFieldError?.message || error.message || "Dữ liệu không hợp lệ." });
  }
  // Trùng khóa duy nhất mà service chưa tự xử lý.
  if (error.code === 11000) return res.status(409).json({ message: "Dữ liệu bị trùng với bản ghi đã có." });
  const status = error.status || 500;
  if (status >= 500) {
    console.error(error);
    return res.status(status).json({ message: "Đã xảy ra lỗi máy chủ." });
  }
  return res.status(status).json({ message: error.message || "Yêu cầu không hợp lệ." });
}

module.exports = { errorHandler };
