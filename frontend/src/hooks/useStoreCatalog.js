import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api.js";
import { money } from "../utils/format.js";
import { BRANDS } from "../utils/store.js";

export function useStoreCatalog({ setToast }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const querySignature = searchParams.toString();
  const filters = useMemo(() => {
    const params = new URLSearchParams(querySignature);
    return {
      page: Math.max(1, Number.parseInt(params.get("page"), 10) || 1),
      limit: 9,
      brand: params.get("brand") || "",
      ram: params.get("ram") || "",
      storage: params.get("storage") || "",
      minPrice: params.get("minPrice") || "",
      maxPrice: params.get("maxPrice") || "",
      search: params.get("search") || "",
      sort: params.get("sort") || "",
    };
  }, [querySignature]);
  const [priceDraft, setPriceDraft] = useState({ minPrice: filters.minPrice, maxPrice: filters.maxPrice });
  const [searchInput, setSearchInput] = useState(filters.search);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const filterDrawerRef = useRef(null);
  const productsRef = useRef(null);
  const previousPage = useRef(filters.page);
  const previousUrlSearch = useRef(filters.search);
  const previousUrlPrice = useRef({ minPrice: filters.minPrice, maxPrice: filters.maxPrice });
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("quannguyenmobile-favorites") || "[]");
    } catch (error) {
      console.error("Không thể đọc danh sách yêu thích đã lưu:", error);
      return [];
    }
  });

  const updateQuery = useCallback(
    (updates, { replace = false, resetPage = true } = {}) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          Object.entries(updates).forEach(([key, value]) => {
            if (value === "" || value === null || value === undefined) next.delete(key);
            else next.set(key, String(value));
          });
          if (resetPage && !Object.hasOwn(updates, "page")) next.delete("page");
          return next;
        },
        { replace, preventScrollReset: true },
      );
    },
    [setSearchParams],
  );

  const updateFilter = useCallback(
    (key, value) => {
      updateQuery({ [key]: value });
    },
    [updateQuery],
  );

  const toggleFilter = useCallback(
    (key, value, checked) => {
      const selected = filters[key] ? filters[key].split(",").filter(Boolean) : [];
      const updated = checked ? [...new Set([...selected, value])] : selected.filter((item) => item !== value);
      updateFilter(key, updated.join(","));
    },
    [filters, updateFilter],
  );

  const applyPriceRange = useCallback(
    (draft, options = {}) => {
      const min = draft.minPrice.trim();
      const max = draft.maxPrice.trim();
      if (min && max && Number(min) > Number(max)) return;
      if (min === filters.minPrice && max === filters.maxPrice) return;
      updateQuery({ minPrice: min, maxPrice: max }, options);
    },
    [filters.maxPrice, filters.minPrice, updateQuery],
  );

  const clearFilters = useCallback(() => {
    setSearchInput("");
    setPriceDraft({ minPrice: "", maxPrice: "" });
    setSearchParams({}, { preventScrollReset: true });
  }, [setSearchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    api
      .getProducts(filters)
      .then((result) => {
        if (!active) return;
        setProducts(result.products || []);
        setPagination(result.pagination || { total: 0, pages: 1 });
        setLoadError("");
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters]);

  useEffect(() => {
    if (searchInput.trim() === filters.search) return undefined;
    const timer = window.setTimeout(() => {
      updateQuery({ search: searchInput.trim() }, { replace: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters.search, searchInput, updateQuery]);

  useEffect(() => {
    if (previousUrlSearch.current !== filters.search) {
      previousUrlSearch.current = filters.search;
      setSearchInput(filters.search);
    }
    if (
      previousUrlPrice.current.minPrice !== filters.minPrice ||
      previousUrlPrice.current.maxPrice !== filters.maxPrice
    ) {
      previousUrlPrice.current = { minPrice: filters.minPrice, maxPrice: filters.maxPrice };
      setPriceDraft({ minPrice: filters.minPrice, maxPrice: filters.maxPrice });
    }
  }, [filters.maxPrice, filters.minPrice, filters.search]);

  useEffect(() => {
    const timer = window.setTimeout(() => applyPriceRange(priceDraft, { replace: true }), 600);
    return () => window.clearTimeout(timer);
  }, [applyPriceRange, priceDraft]);

  useEffect(() => {
    if (previousPage.current !== filters.page) {
      previousPage.current = filters.page;
      productsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [filters.page]);

  useEffect(() => {
    const dialog = filterDrawerRef.current;
    if (!dialog) return;
    if (filterDrawerOpen && !dialog.open) dialog.showModal();
    if (!filterDrawerOpen && dialog.open) dialog.close();
  }, [filterDrawerOpen]);

  function toggleFavorite(id) {
    const updated = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    setFavorites(updated);
    localStorage.setItem("quannguyenmobile-favorites", JSON.stringify(updated));
    setToast({
      message: updated.includes(id) ? "Đã thêm vào danh sách yêu thích." : "Đã bỏ khỏi danh sách yêu thích.",
    });
  }
  const totalPages = Math.max(1, pagination.pages || 1);
  const pages = getPaginationPages(filters.page, totalPages);
  const activeChips = [
    ...filters.brand
      .split(",")
      .filter(Boolean)
      .map((value) => ({ key: "brand", value, label: BRANDS.find(([brand]) => brand === value)?.[1] || value })),
    ...filters.ram
      .split(",")
      .filter(Boolean)
      .map((value) => ({ key: "ram", value, label: `RAM ${value}GB` })),
    ...filters.storage
      .split(",")
      .filter(Boolean)
      .map((value) => ({ key: "storage", value, label: value })),
    ...(filters.minPrice || filters.maxPrice
      ? [
          {
            key: "price",
            label: `${filters.minPrice ? money(Number(filters.minPrice)) : "0₫"} – ${filters.maxPrice ? money(Number(filters.maxPrice)) : "Không giới hạn"}`,
          },
        ]
      : []),
    ...(filters.search ? [{ key: "search", label: `Tìm: ${filters.search}` }] : []),
  ];
  const activeFilterCount = activeChips.length;
  const priceError =
    priceDraft.minPrice && priceDraft.maxPrice && Number(priceDraft.minPrice) > Number(priceDraft.maxPrice)
      ? "Giá tối thiểu không thể lớn hơn giá tối đa."
      : "";
  const filterProps = {
    filters,
    priceDraft,
    priceError,
    onToggle: toggleFilter,
    onPriceDraft: setPriceDraft,
    onPriceEnter: () => applyPriceRange(priceDraft),
    onPriceQuick: (minPrice, maxPrice) => {
      const next = { minPrice, maxPrice };
      setPriceDraft(next);
      applyPriceRange(next);
    },
    onClear: clearFilters,
  };

  return {
    filters,
    priceDraft,
    setPriceDraft,
    searchInput,
    setSearchInput,
    products,
    pagination,
    loading,
    loadError,
    filterDrawerOpen,
    setFilterDrawerOpen,
    filterDrawerRef,
    productsRef,
    favorites,
    toggleFavorite,
    toggleFilter,
    updateQuery,
    updateFilter,
    clearFilters,
    totalPages,
    pages,
    activeChips,
    activeFilterCount,
    filterProps,
  };
}

function getPaginationPages(current, total) {
  const visible = new Set([1, total]);
  for (let page = Math.max(2, current - 2); page <= Math.min(total - 1, current + 2); page += 1) visible.add(page);
  const sorted = [...visible].sort((a, b) => a - b);
  return sorted.reduce((result, page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("ellipsis");
    result.push(page);
    return result;
  }, []);
}
