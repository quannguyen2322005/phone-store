import { BRANDS } from "../../utils/store.js";

export function FilterControls({
  brands = BRANDS,
  filters,
  priceDraft,
  priceError,
  onToggle,
  onPriceDraft,
  onPriceEnter,
  onPriceQuick,
  onClear,
}) {
  return (
    <>
      <div className="filter-title">
        Bộ lọc{" "}
        <button className="clear-filter" type="button" onClick={onClear}>
          Xóa tất cả
        </button>
      </div>
      <FilterGroup
        title="Thương hiệu"
        options={brands}
        selected={filters.brand}
        onChange={(value, checked) => onToggle("brand", value, checked)}
      />
      <div className="filter-group">
        <h3>Mức giá (₫)</h3>
        <div className="price-range">
          <input
            type="number"
            min="0"
            step="1000000"
            placeholder="Từ"
            aria-label="Giá tối thiểu"
            value={priceDraft.minPrice}
            onKeyDown={(event) => {
              if (event.key === "Enter") onPriceEnter();
            }}
            onChange={(event) => onPriceDraft((draft) => ({ ...draft, minPrice: event.target.value }))}
          />
          <input
            type="number"
            min="0"
            step="1000000"
            placeholder="Đến"
            aria-label="Giá tối đa"
            value={priceDraft.maxPrice}
            onKeyDown={(event) => {
              if (event.key === "Enter") onPriceEnter();
            }}
            onChange={(event) => onPriceDraft((draft) => ({ ...draft, maxPrice: event.target.value }))}
          />
        </div>
        {priceError && (
          <small className="price-error" role="alert">
            {priceError}
          </small>
        )}
        <div className="price-quick-filters">
          <button type="button" onClick={() => onPriceQuick("", "5000000")}>
            Dưới 5 triệu
          </button>
          <button type="button" onClick={() => onPriceQuick("5000000", "10000000")}>
            5–10 triệu
          </button>
          <button type="button" onClick={() => onPriceQuick("10000000", "20000000")}>
            10–20 triệu
          </button>
          <button type="button" onClick={() => onPriceQuick("20000000", "")}>
            Trên 20 triệu
          </button>
        </div>
      </div>
      <FilterGroup
        title="RAM"
        options={[
          ["8", "8GB"],
          ["12", "12GB"],
          ["16", "16GB"],
        ]}
        selected={filters.ram}
        onChange={(value, checked) => onToggle("ram", value, checked)}
      />
      <FilterGroup
        title="Bộ nhớ trong"
        options={[
          ["128GB", "128GB"],
          ["256GB", "256GB"],
          ["512GB", "512GB"],
          ["1TB", "1TB"],
        ]}
        selected={filters.storage}
        onChange={(value, checked) => onToggle("storage", value, checked)}
      />
    </>
  );
}

function FilterGroup({ title, options, selected, onChange }) {
  const values = selected ? selected.split(",") : [];
  return (
    <div className="filter-group">
      <h3>{title}</h3>
      {options.map(([value, label]) => (
        <label className="check-row" key={value}>
          <input
            type="checkbox"
            checked={values.includes(value)}
            onChange={(event) => onChange(value, event.target.checked)}
          />
          {label}
        </label>
      ))}
    </div>
  );
}
