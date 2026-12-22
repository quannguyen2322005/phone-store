import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import MyOrdersPage from "../customer/pages/MyOrdersPage.jsx";
import FavoritesPage from "../customer/pages/FavoritesPage.jsx";
import { FAVORITES_KEY } from "../hooks/useFavorites.js";
import { setAuthToken } from "../utils/authToken.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: {
    baseUrl: "/api",
    assetUrl: (path) => path,
    getMe: vi.fn(),
    getMyOrders: vi.fn(),
    cancelMyOrder: vi.fn(),
    getProduct: vi.fn(),
    getAddresses: vi.fn(async () => ({ addresses: [] })),
  },
}));

const user = { id: "u1", name: "Nguyễn Văn An", email: "an@example.test", role: "customer" };
const order = (code, extra = {}) => ({
  id: code,
  code,
  status: "pending",
  paymentStatus: "unpaid",
  paymentMethod: "COD",
  deliveryMethod: "delivery",
  createdAt: "2026-12-01T08:00:00.000Z",
  total: 5000000,
  items: [
    {
      productId: "p1",
      name: "iPhone kiểm thử",
      image: "",
      storage: "128GB",
      color: "Đen",
      quantity: 1,
      price: 5000000,
    },
  ],
  ...extra,
});

function renderWithProviders(ui) {
  return render(
    <MemoryRouter>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  api.getMe.mockResolvedValue({ user });
});
afterEach(() => cleanup());

describe("Đơn hàng của tôi", () => {
  it("chỉ cho hủy đơn chờ xác nhận chưa thanh toán và cập nhật trạng thái sau khi hủy", async () => {
    setAuthToken("token");
    api.getMyOrders.mockResolvedValue({
      orders: [order("AAAA2222"), order("BBBB3333", { paymentStatus: "paid" })],
      pagination: { page: 1, limit: 10, total: 2, pages: 1 },
    });
    api.cancelMyOrder.mockResolvedValue({ order: order("AAAA2222", { status: "cancelled" }) });
    const setToast = vi.fn();
    renderWithProviders(<MyOrdersPage onOpenCart={() => {}} setToast={setToast} />);

    expect(await screen.findByText("#AAAA2222")).toBeTruthy();
    // Đơn đã thanh toán không có nút hủy.
    expect(screen.getAllByRole("button", { name: "Hủy đơn" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Hủy đơn" }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
    await waitFor(() => expect(api.cancelMyOrder).toHaveBeenCalledWith("AAAA2222"));
    expect(await screen.findByText("Đã hủy")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Hủy đơn" })).toBeNull();
    expect(setToast).toHaveBeenCalledWith({ message: "Đã hủy đơn #AAAA2222." });
  });

  it("báo lỗi từ máy chủ khi hủy không thành công", async () => {
    setAuthToken("token");
    api.getMyOrders.mockResolvedValue({
      orders: [order("CCCC4444")],
      pagination: { page: 1, limit: 10, total: 1, pages: 1 },
    });
    api.cancelMyOrder.mockRejectedValue(new Error("Đơn hàng đã được cửa hàng xử lý nên không thể hủy."));
    renderWithProviders(<MyOrdersPage onOpenCart={() => {}} setToast={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn" }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
    expect((await screen.findByRole("alert")).textContent).toContain("không thể hủy");
    expect(screen.getByText("Chờ xác nhận")).toBeTruthy();
  });
});

describe("Sản phẩm yêu thích", () => {
  it("hiển thị sản phẩm còn bán và tự bỏ sản phẩm đã bị xóa", async () => {
    api.getMe.mockResolvedValue({ user: null });
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(["p1", "gone"]));
    api.getProduct.mockImplementation(async (id) => {
      if (id === "gone") throw Object.assign(new Error("Không tìm thấy sản phẩm."), { status: 404 });
      return {
        product: {
          _id: "p1",
          name: "iPhone kiểm thử",
          brand: "APPLE",
          stock: 3,
          specs: { ram: "8GB" },
          variants: [{ _id: "v1", storage: "128GB", color: "Đen", price: 5000000, originalPrice: 5000000, stock: 3 }],
        },
      };
    });
    renderWithProviders(<FavoritesPage addProductById={() => {}} onOpenCart={() => {}} setToast={() => {}} />);

    expect(await screen.findByRole("link", { name: "iPhone kiểm thử" })).toBeTruthy();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(FAVORITES_KEY))).toEqual(["p1"]));
  });
});
