import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { OrderLedger } from "../admin/components/OrderLedger.jsx";
import { theme } from "../admin/data.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: {
    getOrderPayments: vi.fn(),
    getOrderEvents: vi.fn(),
    recordOrderPayment: vi.fn(),
  },
}));

beforeAll(() => {
  window.ResizeObserver ||= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ||= () => ({
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
});
afterEach(() => cleanup());

const order = { _id: "o1", status: "shipping", paymentStatus: "unpaid", total: 5000000 };

function renderLedger(onRecorded = vi.fn()) {
  return render(
    <MantineProvider theme={theme} forceColorScheme="light">
      <OrderLedger order={order} onRecorded={onRecorded} />
    </MantineProvider>,
  );
}

describe("Sổ thu tiền và lịch sử đơn", () => {
  it("hiện số đã thu, còn phải thu và lịch sử thay đổi", async () => {
    api.getOrderPayments.mockResolvedValue({
      payments: [{ _id: "p1", kind: "payment", amount: 2000000, reference: "FT1", createdAt: "2026-12-20T03:00:00Z" }],
      confirmedAmount: 2000000,
    });
    api.getOrderEvents.mockResolvedValue({
      events: [
        {
          _id: "e1",
          type: "status",
          from: "pending",
          to: "shipping",
          actorRole: "admin",
          createdAt: "2026-12-20T02:00:00Z",
        },
      ],
    });
    renderLedger();
    expect(await screen.findByText(/Trạng thái: Chờ xác nhận → Đang giao/)).toBeTruthy();
    expect(screen.getByText(/3\.000\.000/)).toBeTruthy();
    expect(screen.getByText(/FT1/)).toBeTruthy();
  });

  it("ghi nhận khoản thu đúng số tiền và mã tham chiếu", async () => {
    api.getOrderPayments.mockResolvedValue({ payments: [], confirmedAmount: 0 });
    api.getOrderEvents.mockResolvedValue({ events: [] });
    api.recordOrderPayment.mockResolvedValue({
      order: { ...order, paymentStatus: "paid" },
      payments: [{ _id: "p2", kind: "payment", amount: 5000000 }],
      confirmedAmount: 5000000,
    });
    const onRecorded = vi.fn();
    renderLedger(onRecorded);
    fireEvent.change(await screen.findByLabelText("Số tiền nhận"), { target: { value: "5000000" } });
    fireEvent.change(screen.getByLabelText("Mã tham chiếu (tùy chọn)"), { target: { value: " FT9 " } });
    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận khoản thu" }));
    await waitFor(() =>
      expect(api.recordOrderPayment).toHaveBeenCalledWith("o1", { amount: 5000000, reference: "FT9" }),
    );
    expect(onRecorded).toHaveBeenCalledWith(expect.objectContaining({ paymentStatus: "paid" }));
  });

  it("không gửi khi số tiền vượt quá số còn phải thu", async () => {
    api.getOrderPayments.mockResolvedValue({ payments: [], confirmedAmount: 0 });
    api.getOrderEvents.mockResolvedValue({ events: [] });
    renderLedger();
    fireEvent.change(await screen.findByLabelText("Số tiền nhận"), { target: { value: "9000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận khoản thu" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.recordOrderPayment).not.toHaveBeenCalled();
  });
});
