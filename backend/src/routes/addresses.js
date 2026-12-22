const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validate");
const controller = require("../controllers/addressController");

// Sổ địa chỉ của chính khách đã đăng nhập.
const router = express.Router();
router.use(requireAuth);
router.get("/", controller.list);
router.post("/", controller.create);
router.patch("/:id", validateObjectId("id", "Mã địa chỉ không hợp lệ."), controller.update);
router.delete("/:id", validateObjectId("id", "Mã địa chỉ không hợp lệ."), controller.remove);

module.exports = router;
