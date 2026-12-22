const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");
const env = require("./config/env");
const { apiRateLimit } = require("./middleware/rateLimit");
const { validateJsonBody } = require("./middleware/validate");
const { errorHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const orderRoutes = require("./routes/orders");
const adminRoutes = require("./routes/admin");
const imageRoutes = require("./routes/images");
const { brandRouter, categoryRouter } = require("./routes/catalog");
const addressRoutes = require("./routes/addresses");
const chatRoutes = require("./routes/chat");

const app = express();
if (env.isProduction) {
  // Render đứng sau một proxy; tin đúng một proxy để lấy IP gốc cho rate limit.
  app.set("trust proxy", 1);
}
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
      const error = new Error("Origin này chưa được cho phép truy cập API.");
      error.status = 403;
      return callback(error);
    },
  }),
);
// Ảnh được trình duyệt tải nhiều và cache lâu dài; không tính vào giới hạn tần suất của API.
app.use("/api/images", imageRoutes.publicRouter);
app.use("/api", apiRateLimit);
app.use(express.json({ limit: "1mb" }));
app.use(validateJsonBody);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/products/images", imageRoutes.uploadRouter);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/brands", brandRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/me/addresses", addressRoutes);
app.use("/api/chat", chatRoutes);

if (env.serveFrontend) {
  const frontendBuild = path.join(__dirname, "../../frontend/dist");
  app.use(express.static(frontendBuild));
  app.get("*", (req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(frontendBuild, "index.html"));
  });
}

app.use((req, res) => res.status(404).json({ message: "Không tìm thấy đường dẫn API." }));
app.use(errorHandler);

module.exports = app;
