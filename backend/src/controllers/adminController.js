const { asyncHandler } = require("../utils/asyncHandler");
const adminService = require("../services/adminService");

const overview = asyncHandler(async (req, res) => res.json(await adminService.getOverview()));

module.exports = { overview };
