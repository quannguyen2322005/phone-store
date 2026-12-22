import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { RevenueReport } from "../admin/components/RevenueReport.jsx";
import { theme } from "../admin/data.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: { getRevenueReport: vi.fn() },
}));

const report = (overrides = {}) => ({
  range: "7d",
  unit: "day",
  timezone: "Asia/Ho_Chi_Minh",
  dateBasis: "completedAt",
  points: [
    { label: "2026-12-18", revenue: 0, orders: 0 },
    { label: "2026-12-19", revenue: 5000000, orders: 1 },
    { label: "2026-12-20", revenue: 3000000, orders: 1 },
  ],
  byBrand: [
    { brand: "APPLE", revenue: 5000000, orders: 1 },
    { brand: "SAMSUNG", revenue: 3000000, orders: 1 },
  ],
  totals: { revenue: 8000000, orders: 2, averageOrderValue: 4000000 },
  ...overrides,
});

function renderReport() {
  return render(
    <MantineProvider theme={theme} forceColorScheme="light">
      <RevenueReport />
    </MantineProvider>,
  );
}

beforeAll(() => {
  // jsdom không có ResizeObserver; Mantine dùng nó để đo kích thước.
  window.ResizeObserver ||= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // jsdom không có matchMedia; Mantine cần hàm này khi render.
  window.matchMedia ||= (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
});
beforeEach(() => {
  api.getRevenueReport.mockResolvedValue(report());
});
afterEach(() => cleanup());

describe("Báo cáo doanh thu", () => {
  it("tải 30 ngày mặc định, hiện tổng và biểu đồ cột", async () => {
    renderReport();
    await waitFor(() => expect(api.getRevenueReport).toHaveBeenCalledWith("30d"));
    expect(await screen.findByRole("img", { name: "Biểu đồ cột doanh thu" })).toBeTruthy();
    expect(screen.getByText("Đơn đã hoàn thành")).toBeTruthy();
    expect(
      screen.getByText("Múi giờ Asia/Ho_Chi_Minh. Tính theo ngày hoàn thành đơn, chỉ gồm đơn đã hoàn thành."),
    ).toBeTruthy();
  });

  it("chuyển sang biểu đồ đường kiểu chứng khoán có chú giải xanh/đỏ", async () => {
    renderReport();
    fireEvent.click(await screen.findByRole("radio", { name: "Đường" }));
    expect(await screen.findByRole("img", { name: "Biểu đồ đường doanh thu" })).toBeTruthy();
    expect(screen.getByText(/Xanh: tăng so với kỳ trước/)).toBeTruthy();
  });

  it("chuyển sang biểu đồ tròn theo hãng với phần trăm đúng", async () => {
    renderReport();
    fireEvent.click(await screen.findByRole("radio", { name: "Tròn theo hãng" }));
    expect(await screen.findByRole("img", { name: "Biểu đồ tròn doanh thu theo hãng" })).toBeTruthy();
    expect(screen.getByText("62.5%")).toBeTruthy();
    expect(screen.getByText("37.5%")).toBeTruthy();
    expect(screen.getByText("Apple / iPhone")).toBeTruthy();
  });

  it("đổi khoảng thời gian thì tải lại báo cáo", async () => {
    renderReport();
    await screen.findByRole("img", { name: "Biểu đồ cột doanh thu" });
    fireEvent.click(screen.getByRole("radio", { name: "12 tháng" }));
    await waitFor(() => expect(api.getRevenueReport).toHaveBeenLastCalledWith("12m"));
  });

  it("hiện thông báo khi không có doanh thu", async () => {
    api.getRevenueReport.mockResolvedValue(
      report({ totals: { revenue: 0, orders: 0, averageOrderValue: 0 }, byBrand: [] }),
    );
    renderReport();
    expect(await screen.findByText("Chưa có doanh thu trong khoảng thời gian này.")).toBeTruthy();
  });
});
