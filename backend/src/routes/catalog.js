const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const controller = require("../controllers/catalogController");

// Hãng và danh mục: đọc công khai, chỉ Admin thêm mới.
const brandRouter = express.Router();
brandRouter.get("/", controller.brands);
brandRouter.post("/", requireAuth, requireAdmin, controller.createBrand);

const categoryRouter = express.Router();
categoryRouter.get("/", controller.categories);
categoryRouter.post("/", requireAuth, requireAdmin, controller.createCategory);

module.exports = { brandRouter, categoryRouter };
