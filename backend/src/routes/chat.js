const express = require("express");
const { chatRateLimit } = require("../middleware/rateLimit");
const controller = require("../controllers/chatController");

// Chatbot công khai (không cần đăng nhập), có giới hạn tần suất riêng.
const router = express.Router();
router.post("/", chatRateLimit, controller.reply);

module.exports = router;
