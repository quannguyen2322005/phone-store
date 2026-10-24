function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  if (status >= 500) {
    console.error(error);
    return res.status(status).json({ message: "Đã xảy ra lỗi máy chủ." });
  }
  return res.status(status).json({ message: error.message || "Yêu cầu không hợp lệ." });
}

module.exports = { errorHandler };
