const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validate");
const controller = require("../controllers/adminController");

const router = express.Router();
router.use(requireAuth, requireAdmin);
router.get("/overview", controller.overview);
router.get("/revenue", controller.revenueReport);
router.get("/staff", controller.staff);
router.patch("/users/role", controller.setStaffRole);
router.get("/stock-movements", controller.stockMovements);
router.get("/audit-logs", controller.auditLogs);
router.get("/reviews", controller.reviews);
router.delete("/reviews/:id", validateObjectId("id", "Mã đánh giá không hợp lệ."), controller.deleteReview);

module.exports = router;
