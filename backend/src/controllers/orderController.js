const { asyncHandler } = require("../utils/asyncHandler");
const orderService = require("../services/orderService");

const create = asyncHandler(async (req, res) =>
  res.status(201).json(await orderService.createOrder(req.body, req.user?.id || null)),
);
const mine = asyncHandler(async (req, res) => res.json(await orderService.listMyOrders(req.user.id, req.query)));
const cancelMine = asyncHandler(async (req, res) =>
  res.json(await orderService.cancelMyOrder(req.user.id, req.params.id)),
);
const lookup = asyncHandler(async (req, res) => res.json(await orderService.lookupOrder(req.query)));
const list = asyncHandler(async (req, res) => res.json(await orderService.listOrders(req.query)));
const updatePaymentStatus = asyncHandler(async (req, res) =>
  res.json(await orderService.updatePaymentStatus(req.params.id, req.body?.paymentStatus, req.user)),
);
const updateStatus = asyncHandler(async (req, res) =>
  res.json(await orderService.updateStatus(req.params.id, req.body.status, { actor: req.user })),
);
const events = asyncHandler(async (req, res) => res.json(await orderService.listOrderEvents(req.params.id)));
const payments = asyncHandler(async (req, res) => res.json(await orderService.listPayments(req.params.id)));
const recordPayment = asyncHandler(async (req, res) =>
  res.status(201).json(await orderService.recordPayment(req.params.id, req.body, req.user)),
);

module.exports = {
  create,
  mine,
  cancelMine,
  lookup,
  list,
  updatePaymentStatus,
  updateStatus,
  events,
  payments,
  recordPayment,
};
