require("dotenv").config();

const isProduction = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: (process.env.MONGODB_URI || process.env.MONGO_URI || "").trim(),
  jwtSecret: process.env.JWT_SECRET || "",
  clientOrigins: (process.env.CLIENT_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD,
  isProduction,
  serveFrontend: process.env.SERVE_FRONTEND === "true",
};

module.exports = env;
