const { rateLimit } = require("express-rate-limit");

const sharedOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau." },
};

const apiRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, ...sharedOptions });
const registerRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, ...sharedOptions });
const loginRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, ...sharedOptions });
const orderRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, ...sharedOptions });
const orderLookupRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  ...sharedOptions,
  message: { message: "Bạn đã tra cứu quá nhiều lần. Vui lòng thử lại sau." },
});

module.exports = { apiRateLimit, registerRateLimit, loginRateLimit, orderRateLimit, orderLookupRateLimit };
