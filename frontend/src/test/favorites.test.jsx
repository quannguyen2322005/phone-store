import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { FAVORITES_KEY, readFavorites, useFavorites } from "../hooks/useFavorites.js";

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("useFavorites", () => {
  it("bỏ giá trị hỏng hoặc trùng trong localStorage", () => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(["a", "a", 3, "", null, "b"]));
    expect(readFavorites()).toEqual(["a", "b"]);
    localStorage.setItem(FAVORITES_KEY, "{hỏng");
    expect(readFavorites()).toEqual([]);
  });

  it("thêm, bỏ và đồng bộ giữa các nơi dùng", () => {
    const first = renderHook(() => useFavorites());
    const second = renderHook(() => useFavorites());
    let added;
    act(() => {
      added = first.result.current.toggleFavorite("p1");
    });
    expect(added).toBe(true);
    expect(second.result.current.favorites).toEqual(["p1"]);
    act(() => {
      added = second.result.current.toggleFavorite("p1");
    });
    expect(added).toBe(false);
    expect(first.result.current.favorites).toEqual([]);
    expect(JSON.parse(localStorage.getItem(FAVORITES_KEY))).toEqual([]);
  });
});
