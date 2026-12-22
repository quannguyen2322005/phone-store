const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validate");
const controller = require("../controllers/productController");

const router = express.Router();

router.get("/", controller.list);
router.post("/cart-check", controller.checkCart);
router.post("/seed", requireAuth, requireAdmin, controller.seed);
router.get("/:id", validateObjectId("id", "Mã sản phẩm không hợp lệ."), controller.get);
router.get("/:id/reviews", validateObjectId("id", "Mã sản phẩm không hợp lệ."), controller.reviews);
router.post("/:id/reviews", requireAuth, validateObjectId("id", "Mã sản phẩm không hợp lệ."), controller.createReview);
router.post("/", requireAuth, requireAdmin, controller.create);
router.patch("/:id", requireAuth, requireAdmin, validateObjectId("id", "Mã sản phẩm không hợp lệ."), controller.update);
router.delete(
  "/:id",
  requireAuth,
  requireAdmin,
  validateObjectId("id", "Mã sản phẩm không hợp lệ."),
  controller.remove,
);

module.exports = router;
