const { rateLimit } = require("express-rate-limit");

const sharedOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau." },
};

const apiRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, ...sharedOptions });
const registerRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, ...sharedOptions });
const loginRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, ...sharedOptions });
// ORDER_RATE_LIMIT chỉ dùng để bộ test tạo nhiều đơn; mặc định 10 đơn mỗi giờ cho mỗi IP.
const orderRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.ORDER_RATE_LIMIT) || 10,
  ...sharedOptions,
});
const chatRateLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, ...sharedOptions });
const orderLookupRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  ...sharedOptions,
  message: { message: "Bạn đã tra cứu quá nhiều lần. Vui lòng thử lại sau." },
});

module.exports = { apiRateLimit, registerRateLimit, loginRateLimit, orderRateLimit, orderLookupRateLimit, chatRateLimit };
