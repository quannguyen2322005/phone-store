const { asyncHandler } = require("../utils/asyncHandler");
const orderService = require("../services/orderService");

const create = asyncHandler(async (req, res) => res.status(201).json(await orderService.createOrder(req.body)));
const lookup = asyncHandler(async (req, res) => res.json(await orderService.lookupOrder(req.query)));
const list = asyncHandler(async (req, res) => res.json(await orderService.listOrders(req.query)));
const updatePaymentStatus = asyncHandler(async (req, res) =>
  res.json(await orderService.updatePaymentStatus(req.params.id, req.body?.paymentStatus)),
);
const updateStatus = asyncHandler(async (req, res) =>
  res.json(await orderService.updateStatus(req.params.id, req.body.status)),
);

module.exports = { create, lookup, list, updatePaymentStatus, updateStatus };
