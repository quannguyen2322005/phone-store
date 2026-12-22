import { useEffect, useState } from "react";
import { api } from "../../services/api.js";

const DEFAULT_CATEGORY_OPTIONS = [{ value: "Smartphone", label: "Smartphone" }];

// Danh sách danh mục cho form sản phẩm Admin, dạng { value, label }; lỗi tải thì dùng danh sách mặc định.
export function useCategoryOptions() {
  const [options, setOptions] = useState(DEFAULT_CATEGORY_OPTIONS);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => api.getCategories())
      .then((result) => {
        if (active && result.categories?.length) {
          setOptions(result.categories.map(({ name }) => ({ value: name, label: name })));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return options;
}
