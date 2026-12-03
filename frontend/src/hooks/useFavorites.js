import { useCallback, useEffect, useState } from "react";

export const FAVORITES_KEY = "quannguyenmobile-favorites";
const FAVORITES_EVENT = "phone-store-favorites-update";

export function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((id) => typeof id === "string" && id))] : [];
  } catch (error) {
    console.error("Không thể đọc danh sách yêu thích đã lưu:", error);
    return [];
  }
}

// Danh sách yêu thích dùng chung cho header, trang chủ, trang chi tiết và trang yêu thích; đồng bộ giữa các tab.
export function useFavorites() {
  const [favorites, setFavorites] = useState(readFavorites);

  useEffect(() => {
    const update = () => setFavorites(readFavorites());
    window.addEventListener("storage", update);
    window.addEventListener(FAVORITES_EVENT, update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener(FAVORITES_EVENT, update);
    };
  }, []);

  const save = useCallback((next) => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    setFavorites(next);
    window.dispatchEvent(new Event(FAVORITES_EVENT));
  }, []);

  // Trả về true nếu sản phẩm vừa được thêm, false nếu vừa bị bỏ.
  const toggleFavorite = useCallback(
    (id) => {
      const current = readFavorites();
      const added = !current.includes(id);
      save(added ? [...current, id] : current.filter((item) => item !== id));
      return added;
    },
    [save],
  );

  const removeFavorites = useCallback((ids) => save(readFavorites().filter((id) => !ids.includes(id))), [save]);

  return { favorites, toggleFavorite, removeFavorites };
}
