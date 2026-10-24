const Product = require("../models/Product");
const Order = require("../models/Order");

async function getOverview() {
  const [revenue, newOrders, lowStock, productCount, lowStockProducts] = await Promise.all([
    Order.aggregate([{ $match: { status: "completed" } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
    Order.countDocuments({ status: "pending" }),
    Product.countDocuments({ stock: { $lte: 5 } }),
    Product.countDocuments(),
    Product.find({ stock: { $lte: 5 } })
      .sort({ stock: 1, _id: 1 })
      .limit(5)
      .select("_id name stock"),
  ]);
  return {
    revenue: revenue[0]?.total || 0,
    newOrders,
    lowStock,
    productCount,
    lowStockProducts: lowStockProducts.map(({ _id, name, stock }) => ({ id: String(_id), name, stock })),
  };
}

module.exports = { getOverview };
