const { asyncHandler } = require("../utils/asyncHandler");
const adminService = require("../services/adminService");
const auditService = require("../services/auditService");

const overview = asyncHandler(async (req, res) => res.json(await adminService.getOverview()));
const revenueReport = asyncHandler(async (req, res) =>
  res.json(await adminService.getRevenueReport(req.query.range || "30d")),
);

const setStaffRole = asyncHandler(async (req, res) =>
  res.json(await adminService.setStaffRole(req.body?.email, req.body?.role, req.user)),
);
const stockMovements = asyncHandler(async (req, res) => res.json(await adminService.listStockMovements(req.query)));
const auditLogs = asyncHandler(async (req, res) => res.json(await auditService.listAuditLogs(req.query)));

module.exports = { overview, revenueReport, setStaffRole, stockMovements, auditLogs };
