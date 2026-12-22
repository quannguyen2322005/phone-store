const express = require("express");
const { requireAuth, optionalAuth, requireStaff } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validate");
const { orderRateLimit, orderLookupRateLimit } = require("../middleware/rateLimit");
const controller = require("../controllers/orderController");

const router = express.Router();

router.post("/", orderRateLimit, optionalAuth, controller.create);
router.get("/mine", requireAuth, controller.mine);
router.post(
  "/mine/:id/cancel",
  requireAuth,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.cancelMine,
);
router.get("/lookup", orderLookupRateLimit, controller.lookup);
router.get("/", requireAuth, requireStaff, controller.list);
router.patch(
  "/:id/payment-status",
  requireAuth,
  requireStaff,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.updatePaymentStatus,
);
router.patch(
  "/:id/status",
  requireAuth,
  requireStaff,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.updateStatus,
);

router.get(
  "/:id/events",
  requireAuth,
  requireStaff,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.events,
);
router.get(
  "/:id/payments",
  requireAuth,
  requireStaff,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.payments,
);
router.post(
  "/:id/payments",
  requireAuth,
  requireStaff,
  validateObjectId("id", "Mã đơn hàng không hợp lệ."),
  controller.recordPayment,
);

module.exports = router;
