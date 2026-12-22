const { asyncHandler } = require("../utils/asyncHandler");
const catalogService = require("../services/catalogService");

const brands = asyncHandler(async (req, res) => res.json({ brands: await catalogService.listBrands() }));
const categories = asyncHandler(async (req, res) => res.json({ categories: await catalogService.listCategories() }));
const createBrand = asyncHandler(async (req, res) =>
  res.status(201).json(await catalogService.createBrand(req.body, req.user)),
);
const createCategory = asyncHandler(async (req, res) =>
  res.status(201).json(await catalogService.createCategory(req.body?.name, req.user)),
);

module.exports = { brands, categories, createBrand, createCategory };
