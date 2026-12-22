import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { StaffManager } from "../admin/components/StaffManager.jsx";
import { theme } from "../admin/data.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: { setStaffRole: vi.fn() },
}));

beforeAll(() => {
  window.matchMedia ||= () => ({
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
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
