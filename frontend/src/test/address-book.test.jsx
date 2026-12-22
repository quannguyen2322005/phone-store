import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import AddressBook from "../customer/components/AddressBook.jsx";
import { useCategoryOptions } from "../admin/hooks/useCategoryOptions.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: {
    getAddresses: vi.fn(),
    updateAddress: vi.fn(),
    deleteAddress: vi.fn(),
    getCategories: vi.fn(),
  },
}));

const addresses = [
  { _id: "a1", label: "Nhà", recipient: "An", phone: "0901234567", address: "12 Lê Lợi", isDefault: true },
  { _id: "a2", label: "Cơ quan", recipient: "Bình", phone: "0907654321", address: "5 Nguyễn Huệ", isDefault: false },
];

beforeEach(() => {
  api.getAddresses.mockResolvedValue({ addresses: structuredClone(addresses) });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AddressBook", () => {
  it("hiện địa chỉ và đánh dấu mặc định", async () => {
    render(<AddressBook />);
    expect(await screen.findByText("12 Lê Lợi")).toBeTruthy();
    expect(screen.getByText(/Mặc định/)).toBeTruthy();
    // Địa chỉ đã là mặc định thì không có nút đặt làm mặc định.
    expect(screen.getAllByRole("button", { name: "Đặt làm mặc định" })).toHaveLength(1);
  });

  it("sửa địa chỉ và gửi các trường đã đổi", async () => {
    api.updateAddress.mockResolvedValue({ address: { ...addresses[1], recipient: "Bình Trần" } });
    render(<AddressBook />);
    await screen.findByText("5 Nguyễn Huệ");
    fireEvent.click(screen.getAllByRole("button", { name: "Sửa" })[1]);
    fireEvent.change(screen.getByDisplayValue("Bình"), { target: { value: "Bình Trần" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await waitFor(() =>
      expect(api.updateAddress).toHaveBeenCalledWith("a2", {
        label: "Cơ quan",
        recipient: "Bình Trần",
        phone: "0907654321",
        address: "5 Nguyễn Huệ",
      }),
    );
    expect(await screen.findByText(/Bình Trần/)).toBeTruthy();
  });

  it("đặt địa chỉ khác làm mặc định", async () => {
    api.updateAddress.mockResolvedValue({ address: addresses[1] });
    render(<AddressBook />);
    await screen.findByText("5 Nguyễn Huệ");
    fireEvent.click(screen.getByRole("button", { name: "Đặt làm mặc định" }));
    await waitFor(() => expect(api.updateAddress).toHaveBeenCalledWith("a2", { isDefault: true }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Đặt làm mặc định" })).toHaveLength(1));
  });

  it("xóa địa chỉ sau khi xác nhận", async () => {
    api.deleteAddress.mockResolvedValue({ message: "Đã xóa địa chỉ." });
    api.getAddresses
      .mockResolvedValueOnce({ addresses: structuredClone(addresses) })
      .mockResolvedValueOnce({ addresses: [addresses[0]] });
    render(<AddressBook />);
    await screen.findByText("5 Nguyễn Huệ");
    fireEvent.click(screen.getAllByRole("button", { name: "Xóa" })[1]);
    expect(api.deleteAddress).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận xóa" }));
    await waitFor(() => expect(api.deleteAddress).toHaveBeenCalledWith("a2"));
    await waitFor(() => expect(screen.queryByText("5 Nguyễn Huệ")).toBeNull());
  });

  it("hiện lỗi từ máy chủ khi sửa thất bại", async () => {
    api.updateAddress.mockRejectedValue(new Error("Số điện thoại không hợp lệ."));
    render(<AddressBook />);
    await screen.findByText("12 Lê Lợi");
    fireEvent.click(screen.getAllByRole("button", { name: "Sửa" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Số điện thoại không hợp lệ.")).toBeTruthy();
  });
});

describe("useCategoryOptions", () => {
  it("dùng danh mục từ máy chủ khi tải được", async () => {
    api.getCategories.mockResolvedValue({ categories: [{ name: "Tầm trung" }] });
    const { result } = renderHook(() => useCategoryOptions());
    await waitFor(() => expect(result.current).toEqual([{ value: "Tầm trung", label: "Tầm trung" }]));
  });

  it("giữ danh mục mặc định khi tải lỗi", async () => {
    api.getCategories.mockRejectedValue(new Error("mất mạng"));
    const { result } = renderHook(() => useCategoryOptions());
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current).toEqual([{ value: "Smartphone", label: "Smartphone" }]);
  });
});
