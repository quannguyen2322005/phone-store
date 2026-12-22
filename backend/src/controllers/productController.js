const { asyncHandler } = require("../utils/asyncHandler");
const productService = require("../services/productService");
const reviewService = require("../services/reviewService");

const list = asyncHandler(async (req, res) => res.json(await productService.listProducts(req.query)));
const checkCart = asyncHandler(async (req, res) => res.json(await productService.checkCart(req.body.items)));
const seed = asyncHandler(async (req, res) => res.json(await productService.seedProducts()));
const get = asyncHandler(async (req, res) => res.json(await productService.getProduct(req.params.id)));
const create = asyncHandler(async (req, res) =>
  res.status(201).json(await productService.createProduct(req.body, req.user)),
);
const update = asyncHandler(async (req, res) =>
  res.json(await productService.updateProduct(req.params.id, req.body, req.user)),
);
const remove = asyncHandler(async (req, res) => res.json(await productService.deleteProduct(req.params.id, req.user)));
const reviews = asyncHandler(async (req, res) => res.json(await reviewService.listReviews(req.params.id, req.query)));
const createReview = asyncHandler(async (req, res) =>
  res.status(201).json(await reviewService.createReview(req.user.id, req.params.id, req.body)),
);

module.exports = { list, checkCart, seed, get, create, update, remove, reviews, createReview };
