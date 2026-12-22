import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { ReviewManager } from "../admin/components/ReviewManager.jsx";
import { theme } from "../admin/data.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: { getAdminReviews: vi.fn(), deleteAdminReview: vi.fn() },
}));

beforeAll(() => {
  window.matchMedia ||= () => ({
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
  window.ResizeObserver ||= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const page = (reviews) => ({
  reviews,
  pagination: { page: 1, limit: 20, total: reviews.length, pages: 1 },
});
const sample = [
  {
    id: "r1",
    rating: 5,
    comment: "Máy đẹp",
    createdAt: "2026-12-20T03:00:00Z",
    author: "Nguyễn Văn An",
    product: { id: "p1", name: "iPhone 17" },
  },
  {
    id: "r2",
    rating: 1,
    comment: "",
    createdAt: "2026-12-21T03:00:00Z",
    author: "Lê Thị Kiểm",
    product: { id: "p2", name: "Samsung S25" },
  },
];

function renderManager() {
  return render(
    <MantineProvider theme={theme} forceColorScheme="light">
      <ReviewManager />
    </MantineProvider>,
  );
}

describe("Quản lý đánh giá", () => {
  it("hiện danh sách đánh giá với tên đầy đủ và số sao", async () => {
    api.getAdminReviews.mockResolvedValue(page(sample));
    renderManager();
    expect(await screen.findByText("Nguyễn Văn An")).toBeTruthy();
    expect(screen.getByText("Lê Thị Kiểm")).toBeTruthy();
    expect(screen.getByText("★★★★★")).toBeTruthy();
    expect(screen.getByText("(Không có nhận xét)")).toBeTruthy();
    expect(screen.getByText("Danh sách đánh giá (2)")).toBeTruthy();
  });

  it("xóa đánh giá sau khi xác nhận rồi tải lại danh sách", async () => {
    api.getAdminReviews.mockResolvedValueOnce(page(sample)).mockResolvedValueOnce(page([sample[0]]));
    api.deleteAdminReview.mockResolvedValue({ message: "Đã xóa đánh giá." });
    renderManager();
    await screen.findByText("Lê Thị Kiểm");

    const row = screen.getByText("Lê Thị Kiểm").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Xóa" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Samsung S25/)).toBeTruthy();
    expect(api.deleteAdminReview).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Xóa đánh giá" }));
    await waitFor(() => expect(api.deleteAdminReview).toHaveBeenCalledWith("r2"));
    await waitFor(() => expect(screen.queryByText("Lê Thị Kiểm")).toBeNull());
  });

  it("hiện lỗi khi không tải được danh sách", async () => {
    api.getAdminReviews.mockRejectedValue(new Error("Mất kết nối"));
    renderManager();
    expect(await screen.findByText("Mất kết nối")).toBeTruthy();
  });
});
