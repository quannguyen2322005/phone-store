const { asyncHandler } = require("../utils/asyncHandler");
const addressService = require("../services/addressService");

const list = asyncHandler(async (req, res) => res.json(await addressService.listAddresses(req.user.id)));
const create = asyncHandler(async (req, res) =>
  res.status(201).json(await addressService.createAddress(req.user.id, req.body)),
);
const update = asyncHandler(async (req, res) =>
  res.json(await addressService.updateAddress(req.user.id, req.params.id, req.body)),
);
const remove = asyncHandler(async (req, res) =>
  res.json(await addressService.deleteAddress(req.user.id, req.params.id)),
);

module.exports = { list, create, update, remove };
