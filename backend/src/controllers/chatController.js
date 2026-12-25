const { asyncHandler } = require("../utils/asyncHandler");
const chatService = require("../services/chatService");

const reply = asyncHandler(async (req, res) => res.json(await chatService.reply(req.body?.message, req.body?.history)));

module.exports = { reply };
