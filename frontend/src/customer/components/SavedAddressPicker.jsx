import { useEffect, useState } from "react";
import { api } from "../../services/api.js";

// Chọn địa chỉ đã lưu để điền vào form đặt hàng, hoặc lưu địa chỉ đang nhập để dùng lần sau.
export default function SavedAddressPicker({ onPick, getCurrent }) {
  const [addresses, setAddresses] = useState([]);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;
    api
      .getAddresses()
      .then((result) => {
        if (active) setAddresses(result.addresses);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function saveCurrent() {
    const current = getCurrent();
    if (!current.recipient || !current.phone || !current.address) {
      setSaveMessage("Nhập đủ tên, số điện thoại và địa chỉ trước khi lưu.");
      return;
    }
    try {
      const result = await api.createAddress({ ...current, label: "Đã lưu khi đặt hàng" });
      setAddresses((list) => [...list, result.address]);
      setSaveMessage("Đã lưu địa chỉ.");
    } catch (requestError) {
      setSaveMessage(requestError.message);
    }
  }

  return (
    <div className="form-field saved-address">
      {addresses.length > 0 && (
        <>
          <label htmlFor="saved-address">Địa chỉ đã lưu</label>
          <select
            id="saved-address"
            defaultValue=""
            onChange={(event) => {
              const picked = addresses.find((item) => item._id === event.target.value);
              if (picked) onPick(picked);
            }}
          >
            <option value="">Chọn địa chỉ đã lưu</option>
            {addresses.map((item) => (
              <option key={item._id} value={item._id}>
                {item.label}: {item.recipient} – {item.address}
              </option>
            ))}
          </select>
        </>
      )}
      <button className="button secondary" type="button" onClick={saveCurrent}>
        Lưu địa chỉ này
      </button>
      {saveMessage && <small role="status">{saveMessage}</small>}
    </div>
  );
}
