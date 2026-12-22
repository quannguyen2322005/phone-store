import { useEffect, useState } from "react";
import { api } from "../../services/api.js";
import { BRAND_OPTIONS } from "../data.js";

// Danh sách hãng cho form và bộ lọc Admin, dạng { value, label}; lỗi tải thì dùng danh sách mặc định.
export function useBrandOptions() {
  const [options, setOptions] = useState(BRAND_OPTIONS);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => api.getBrands())
      .then((result) => {
        if (active && result.brands?.length) {
          setOptions(result.brands.map(({ code, label }) => ({ value: code, label })));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return options;
}
