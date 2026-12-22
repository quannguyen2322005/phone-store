import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { BRANDS } from "../utils/store.js";

// Danh sách hãng từ máy chủ, dạng [code, nhãn]; nếu không tải được thì giữ danh sách mặc định.
export function useBrands() {
  const [brands, setBrands] = useState(BRANDS);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => api.getBrands())
      .then((result) => {
        if (active && result.brands?.length) setBrands(result.brands.map(({ code, label }) => [code, label]));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return brands;
}
