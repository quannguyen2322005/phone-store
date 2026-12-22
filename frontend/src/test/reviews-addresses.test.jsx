import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductReviews from "../customer/components/ProductReviews.jsx";
import SavedAddressPicker from "../customer/components/SavedAddressPicker.jsx";
import { api } from "../services/api.js";
import { setAuthToken } from "../utils/authToken.js";
import { AuthProvider } from "../context/AuthContext.jsx";

vi.mock("../services/api.js", () => ({
  api: {
    getProductReviews: vi.fn(),
    createProductReview: vi.fn(),
    getAddresses: vi.fn(),
    createAddress: vi.fn(),
    getMe: vi.fn(),
  },
}));

// ProductReviews và SavedAddressPicker đọc AuthContext; cung cấp token tối thiểu qua localStorage là đủ cho test.
const reviewPage = {
  reviews: [{ id: "r1", rating: 5, comment: "Máy đẹp", author: "An", createdAt: "2026-12-20T03:00:00Z" }],
  summary: { average: 5, count: 1 },
  pagination: { page: 1, pages: 1 },
};

beforeEach(() => {
  localStorage.clear();
  api.getMe.mockResolvedValue({ user: { id: "u1", name: "An", email: "an@example.test", role: "customer" } });
});
afterEach(() => cleanup());

describe("Đánh giá sản phẩm", () => {
  it("hiện đánh giá và mời đăng nhập khi khách chưa đăng nhập", async () => {
    api.getProductReviews.mockResolvedValue(reviewPage);
    render(
      <MemoryRouter>
        <AuthProvider>
          <ProductReviews productId="p1" />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Máy đẹp")).toBeTruthy();
    expect(screen.getByText("1 đánh giá", { exact: false })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gửi đánh giá" })).toBeNull();
  });

  it("hiện thông báo lỗi từ máy chủ khi gửi không được", async () => {
    setAuthToken("token-test");
    api.getProductReviews.mockResolvedValue({ ...reviewPage, reviews: [] });
    api.createProductReview.mockRejectedValue(new Error("Bạn chỉ có thể đánh giá sản phẩm đã mua và nhận hàng."));
    render(
      <MemoryRouter>
        <AuthProvider>
          <ProductReviews productId="p1" />
        </AuthProvider>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Gửi đánh giá" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Bạn chỉ có thể đánh giá sản phẩm đã mua"),
    );
    expect(api.createProductReview).toHaveBeenCalledWith("p1", { rating: 5, comment: "" });
  });
});

describe("Địa chỉ đã lưu khi đặt hàng", () => {
  it("chọn địa chỉ đã lưu thì trả về đúng thông tin", async () => {
    api.getAddresses.mockResolvedValue({
      addresses: [{ _id: "a1", label: "Nhà", recipient: "An", phone: "0901234567", address: "12 Lê Lợi" }],
    });
    const onPick = vi.fn();
    render(<SavedAddressPicker onPick={onPick} getCurrent={() => ({})} />);
    const select = await screen.findByLabelText("Địa chỉ đã lưu");
    fireEvent.change(select, { target: { value: "a1" } });
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ recipient: "An", address: "12 Lê Lợi" }));
  });

  it("không lưu khi thiếu thông tin", async () => {
    api.getAddresses.mockResolvedValue({ addresses: [] });
    render(<SavedAddressPicker onPick={vi.fn()} getCurrent={() => ({ recipient: "", phone: "", address: "" })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Lưu địa chỉ này" }));
    expect(await screen.findByText("Nhập đủ tên, số điện thoại và địa chỉ trước khi lưu.")).toBeTruthy();
    expect(api.createAddress).not.toHaveBeenCalled();
  });
});
