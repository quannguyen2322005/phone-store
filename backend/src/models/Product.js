const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema(
  {
    storage: { type: String, required: true, trim: true, maxlength: [50, "Dung lượng tối đa 50 ký tự."] },
    color: { type: String, required: true, trim: true, maxlength: [50, "Tên màu tối đa 50 ký tự."] },
    colorHex: { type: String, default: "#d9d9d9", match: /^#[0-9a-fA-F]{6}$/ },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    image: { type: String, trim: true, default: "", maxlength: [500, "Đường dẫn ảnh tối đa 500 ký tự."] },
  },
  { _id: true },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Vui lòng nhập tên điện thoại."],
      trim: true,
      maxlength: [140, "Tên điện thoại tối đa 140 ký tự."],
    },
    brand: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      // Hãng được kiểm tra theo danh mục Brand trong catalogService, không còn enum cố định.
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: "Smartphone",
      maxlength: [60, "Danh mục tối đa 60 ký tự."],
    },
    variants: {
      type: [variantSchema],
      validate: [(variants) => variants.length > 0 && variants.length <= 50, "Sản phẩm cần từ 1 đến 50 phiên bản."],
    },
    // Hai trường này được tự tính từ biến thể rẻ nhất (xem hook bên dưới), không nhập tay.
    originalPrice: { type: Number, min: 0, default: 0 },
    salePrice: { type: Number, min: 0, default: 0 },
    specs: {
      screen: { type: String, trim: true, default: "", maxlength: [200, "Thông số tối đa 200 ký tự."] },
      chip: { type: String, trim: true, default: "", maxlength: [200, "Thông số tối đa 200 ký tự."] },
      ram: { type: String, trim: true, default: "", maxlength: [200, "Thông số tối đa 200 ký tự."] },
      battery: { type: String, trim: true, default: "", maxlength: [200, "Thông số tối đa 200 ký tự."] },
      camera: { type: String, trim: true, default: "", maxlength: [200, "Thông số tối đa 200 ký tự."] },
    },
    stock: { type: Number, min: 0, default: 0 },
    images: {
      type: [{ type: String, trim: true, maxlength: [500, "Đường dẫn ảnh tối đa 500 ký tự."] }],
      validate: [(images) => images.length <= 10, "Mỗi sản phẩm tối đa 10 ảnh."],
    },
    description: { type: String, trim: true, default: "", maxlength: [5000, "Mô tả tối đa 5000 ký tự."] },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true },
);

productSchema.pre("validate", function syncInventoryAndPrice(next) {
  const variants = this.variants || [];
  this.stock = variants.reduce((total, variant) => total + variant.stock, 0);
  if (variants.length) {
    const cheapest = variants.reduce((best, variant) => (variant.price < best.price ? variant : best));
    this.salePrice = cheapest.price;
    this.originalPrice = Math.max(cheapest.originalPrice, cheapest.price);
  }
  next();
});

productSchema.index({ brand: 1, salePrice: 1 });
// Tên duy nhất, không phân biệt hoa thường: dữ liệu mẫu dùng tên làm khóa khi nạp lại.
productSchema.index({ name: 1 }, { unique: true, collation: { locale: "vi", strength: 2 } });
// Thứ tự mặc định của trang chủ: nổi bật trước, mới trước.
productSchema.index({ featured: -1, createdAt: -1 });
productSchema.index({ name: "text", brand: "text" });

module.exports = mongoose.model("Product", productSchema);
