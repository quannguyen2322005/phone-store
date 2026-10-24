const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { registerRateLimit, loginRateLimit } = require("../middleware/rateLimit");
const controller = require("../controllers/authController");

const router = express.Router();

router.post("/register", registerRateLimit, controller.register);
router.post("/login", loginRateLimit, controller.login);
router.get("/me", requireAuth, controller.me);

module.exports = router;
