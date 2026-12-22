import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { useBrands } from "../hooks/useBrands.js";
import { BRANDS } from "../utils/store.js";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: { getBrands: vi.fn() },
}));

afterEach(() => cleanup());

describe("useBrands", () => {
  it("dùng danh sách hãng từ máy chủ khi tải được", async () => {
    api.getBrands.mockResolvedValue({ brands: [{ code: "NOKIA", label: "Nokia" }] });
    const { result } = renderHook(() => useBrands());
    await waitFor(() => expect(result.current).toEqual([["NOKIA", "Nokia"]]));
  });

  it("giữ danh sách mặc định khi tải lỗi", async () => {
    api.getBrands.mockRejectedValue(new Error("mất mạng"));
    const { result } = renderHook(() => useBrands());
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current).toBe(BRANDS);
  });
});
