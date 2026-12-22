import { useEffect, useState } from "react";
import { api } from "../../services/api.js";

const EMPTY_FORM = { label: "", recipient: "", phone: "", address: "" };

// Sổ địa chỉ đã lưu của khách đăng nhập: sửa, đặt mặc định và xóa.
export default function AddressBook() {
  const [addresses, setAddresses] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function reload() {
    const result = await api.getAddresses();
    setAddresses(result.addresses);
  }

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => api.getAddresses())
      .then((result) => {
        if (active) setAddresses(result.addresses);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function startEdit(address) {
    setError("");
    setConfirmingId(null);
    setEditingId(address._id);
    setForm({
      label: address.label || "",
      recipient: address.recipient,
      phone: address.phone,
      address: address.address,
    });
  }

  async function saveEdit(event) {
    event.preventDefault();
    setBusyId(editingId);
    setError("");
    try {
      const result = await api.updateAddress(editingId, form);
      setAddresses((list) => list.map((item) => (item._id === editingId ? result.address : item)));
      setEditingId(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  }

  async function makeDefault(id) {
    setBusyId(id);
    setError("");
    try {
      await api.updateAddress(id, { isDefault: true });
      setAddresses((list) => list.map((item) => ({ ...item, isDefault: item._id === id })));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    setBusyId(id);
    setError("");
    try {
      await api.deleteAddress(id);
      setConfirmingId(null);
      await reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="address-book" aria-labelledby="address-book-title">
      <div className="address-book-heading">
        <h2 id="address-book-title">Sổ địa chỉ</h2>
        <p>Địa chỉ được lưu khi đặt hàng. Địa chỉ mặc định sẽ được chọn trước khi bạn đặt hàng.</p>
      </div>

      {error && (
        <p className="my-order-error" role="alert">
          {error}
        </p>
      )}

      {loaded && addresses.length === 0 && !error && (
        <p className="address-book-empty">Bạn chưa lưu địa chỉ nào.</p>
      )}

      <ul className="address-book-list">
        {addresses.map((address) => (
          <li className="address-book-item" key={address._id}>
            {editingId === address._id ? (
              <form className="address-book-form" onSubmit={saveEdit}>
                <label>
                  Tên gợi nhớ
                  <input value={form.label} maxLength={40} onChange={(e) => setForm({ ...form, label: e.target.value })} />
                </label>
                <label>
                  Người nhận
                  <input
                    required
                    value={form.recipient}
                    maxLength={100}
                    onChange={(e) => setForm({ ...form, recipient: e.target.value })}
                  />
                </label>
                <label>
                  Số điện thoại
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </label>
                <label>
                  Địa chỉ
                  <input
                    required
                    value={form.address}
                    maxLength={300}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </label>
                <div className="address-book-actions">
                  <button className="button small" type="submit" disabled={busyId === address._id}>
                    {busyId === address._id ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                  <button className="button small secondary" type="button" onClick={() => setEditingId(null)}>
                    Hủy
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="address-book-info">
                  <strong>
                    {address.label || "Địa chỉ"}
                    {address.isDefault && <span className="address-book-default"> · Mặc định</span>}
                  </strong>
                  <span>
                    {address.recipient} · {address.phone}
                  </span>
                  <span>{address.address}</span>
                </div>
                <div className="address-book-actions">
                  {confirmingId === address._id ? (
                    <>
                      <span>Xóa địa chỉ này?</span>
                      <button
                        className="button small secondary"
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        disabled={busyId === address._id}
                      >
                        Giữ lại
                      </button>
                      <button
                        className="button small danger-outline"
                        type="button"
                        onClick={() => remove(address._id)}
                        disabled={busyId === address._id}
                      >
                        {busyId === address._id ? "Đang xóa..." : "Xác nhận xóa"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="button small secondary" type="button" onClick={() => startEdit(address)}>
                        Sửa
                      </button>
                      {!address.isDefault && (
                        <button
                          className="button small secondary"
                          type="button"
                          onClick={() => makeDefault(address._id)}
                          disabled={busyId === address._id}
                        >
                          Đặt làm mặc định
                        </button>
                      )}
                      <button
                        className="button small danger-outline"
                        type="button"
                        onClick={() => {
                          setError("");
                          setConfirmingId(address._id);
                        }}
                      >
                        Xóa
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
