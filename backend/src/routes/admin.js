const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const controller = require("../controllers/adminController");

const router = express.Router();
router.use(requireAuth, requireAdmin);
router.get("/overview", controller.overview);

module.exports = router;
