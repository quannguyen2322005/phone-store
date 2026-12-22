import { createTheme } from "@mantine/core";
import { notifications } from "@mantine/notifications";

export const PAGE_SIZE = 20;
export const BRAND_OPTIONS = [
  { value: "APPLE", label: "Apple / iPhone" },
  { value: "SAMSUNG", label: "Samsung" },
  { value: "XIAOMI", label: "Xiaomi" },
  { value: "OPPO", label: "OPPO" },
  { value: "ONEPLUS", label: "OnePlus" },
  { value: "VIVO", label: "vivo" },
  { value: "GOOGLE", label: "Google Pixel" },
];
export const STATUS_OPTIONS = [
  { value: "pending", label: "Chờ xác nhận" },
  { value: "shipping", label: "Đang giao" },
  { value: "completed", label: "Đã hoàn thành" },
  { value: "cancelled", label: "Đã hủy" },
];
export const STATUS_COLORS = { pending: "yellow", shipping: "blue", completed: "green", cancelled: "red" };
export const ORDER_FILTERS = [{ value: "", label: "Tất cả" }, ...STATUS_OPTIONS];
export const PAYMENT_FILTERS = [
  { value: "", label: "Tất cả" },
  { value: "unpaid", label: "Chưa thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
];
export const SPEC_FIELDS = [
  ["screen", "Màn hình"],
  ["chip", "Vi xử lý"],
  ["ram", "RAM"],
  ["battery", "Pin"],
  ["camera", "Camera"],
];
export const theme = createTheme({ fontFamily: '"DM Sans", sans-serif', primaryColor: "blue", defaultRadius: "md" });
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const formatDateTime = (value) => {
  const parts = Object.fromEntries(
    dateTime.formatToParts(new Date(value)).map(({ type, value: part }) => [type, part]),
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
};

export const notify = (message, error = false) =>
  notifications.show({ message, color: error ? "red" : "teal", autoClose: 3500 });

let variantKeyCounter = 0;
export const newVariant = () => ({
  key: ++variantKeyCounter,
  storage: "256GB",
  color: "Đen",
  colorHex: "#333333",
  price: 0,
  originalPrice: "",
  stock: 1,
});

export function toForm(product) {
  if (!product) {
    return {
      name: "",
      brand: "APPLE",
      category: "Smartphone",
      description: "",
      featured: false,
      images: [],
      specs: { screen: "", chip: "", ram: "", battery: "", camera: "" },
      variants: [newVariant()],
    };
  }
  return {
    name: product.name,
    brand: product.brand,
    category: product.category || "Smartphone",
    description: product.description || "",
    featured: Boolean(product.featured),
    images: product.images || [],
    specs: Object.fromEntries(SPEC_FIELDS.map(([key]) => [key, product.specs?.[key] || ""])),
    // Giữ nguyên _id và ảnh của từng phiên bản: đơn hàng cũ tham chiếu theo _id này (dùng khi hủy đơn để hoàn kho).
    variants: (product.variants || []).map((variant) => ({
      key: ++variantKeyCounter,
      _id: variant._id,
      storage: variant.storage,
      color: variant.color,
      colorHex: variant.colorHex || "#d9d9d9",
      price: variant.price,
      originalPrice: variant.originalPrice,
      stock: variant.stock,
      image: variant.image || "",
    })),
  };
}
