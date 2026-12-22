const { asyncHandler } = require("../utils/asyncHandler");
const adminService = require("../services/adminService");
const auditService = require("../services/auditService");
const reviewService = require("../services/reviewService");

const overview = asyncHandler(async (req, res) => res.json(await adminService.getOverview()));
const revenueReport = asyncHandler(async (req, res) =>
  res.json(await adminService.getRevenueReport(req.query.range || "30d")),
);

const setStaffRole = asyncHandler(async (req, res) =>
  res.json(await adminService.setStaffRole(req.body?.email, req.body?.role, req.user)),
);
const staff = asyncHandler(async (req, res) => res.json(await adminService.listStaff()));
const stockMovements = asyncHandler(async (req, res) => res.json(await adminService.listStockMovements(req.query)));
const auditLogs = asyncHandler(async (req, res) => res.json(await auditService.listAuditLogs(req.query)));

const reviews = asyncHandler(async (req, res) => res.json(await reviewService.listAllReviews(req.query)));
const deleteReview = asyncHandler(async (req, res) =>
  res.json(await reviewService.deleteReview(req.params.id, req.user)),
);

module.exports = { overview, revenueReport, setStaffRole, stockMovements, auditLogs, reviews, deleteReview, staff };
