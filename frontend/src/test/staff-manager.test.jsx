import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { StaffManager } from "../admin/components/StaffManager.jsx";
import { theme } from "../admin/data.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: { setStaffRole: vi.fn(), getStaff: vi.fn(async () => ({ staff: [] })) },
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
beforeEach(() => {
  // Xóa hàng đợi trả về của test trước để lỗi một test không lan sang test khác.
  api.getStaff.mockReset();
  api.getStaff.mockResolvedValue({ staff: [] });
});
afterEach(() => cleanup());

function renderManager() {
  return render(
    <MantineProvider theme={theme} forceColorScheme="light">
      <StaffManager />
    </MantineProvider>,
  );
}

describe("Phân quyền nhân viên", () => {
  it("cấp quyền nhân viên theo email đã nhập, rồi gỡ quyền", async () => {
    api.setStaffRole.mockResolvedValue({ user: { email: "khach@example.test", role: "staff" } });
    renderManager();
    fireEvent.change(screen.getByLabelText("Email tài khoản"), { target: { value: "  Khach@Example.test " } });
    fireEvent.click(screen.getByRole("button", { name: "Cấp quyền nhân viên" }));
    await waitFor(() => expect(api.setStaffRole).toHaveBeenCalledWith("Khach@Example.test", "staff"));

    fireEvent.change(screen.getByLabelText("Email tài khoản"), { target: { value: "khach@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Gỡ quyền" }));
    await waitFor(() => expect(api.setStaffRole).toHaveBeenLastCalledWith("khach@example.test", "customer"));
  });

  it("không gọi API khi email trống", async () => {
    renderManager();
    fireEvent.click(screen.getByRole("button", { name: "Cấp quyền nhân viên" }));
    await waitFor(() => expect(api.setStaffRole).not.toHaveBeenCalled());
  });
});

describe("Danh sách nhân viên", () => {
  it("hiện tài khoản nhân viên và gỡ quyền ngay trong dòng", async () => {
    api.getStaff
      .mockResolvedValueOnce({
        staff: [{ id: "s1", name: "Phạm Nhân Viên", email: "nv@example.test", createdAt: "2026-12-01T03:00:00Z" }],
      })
      .mockResolvedValueOnce({ staff: [] });
    api.setStaffRole.mockResolvedValue({ user: { email: "nv@example.test", role: "customer" } });
    renderManager();
    expect(await screen.findByText("nv@example.test")).toBeTruthy();
    expect(screen.getByText("Danh sách nhân viên (1)")).toBeTruthy();

    const row = screen.getByText("nv@example.test").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Gỡ quyền" }));
    await waitFor(() => expect(api.setStaffRole).toHaveBeenCalledWith("nv@example.test", "customer"));
    await waitFor(() => expect(screen.queryByText("nv@example.test")).toBeNull());
  });

  it("hiện lỗi khi không tải được danh sách", async () => {
    api.getStaff.mockRejectedValueOnce(new Error("Không có quyền"));
    renderManager();
    expect(await screen.findByText("Không có quyền")).toBeTruthy();
  });
});
