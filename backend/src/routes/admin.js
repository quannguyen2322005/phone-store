const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const controller = require("../controllers/adminController");

const router = express.Router();
router.use(requireAuth, requireAdmin);
router.get("/overview", controller.overview);
router.get("/revenue", controller.revenueReport);
router.patch("/users/role", controller.setStaffRole);
router.get("/stock-movements", controller.stockMovements);
router.get("/audit-logs", controller.auditLogs);

module.exports = router;
