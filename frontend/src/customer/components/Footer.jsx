import { Link } from "react-router-dom";
import { STORE_CONTACT } from "../../utils/store.js";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="logo" to="/">
              <span className="logo-mark">QN</span>QN-Mobiles
            </Link>
            <p>Điện thoại chính hãng, giá niêm yết rõ ràng, bảo hành theo chính sách của hãng.</p>
          </div>
          <nav aria-label="Mua sắm">
            <h2>Mua sắm</h2>
            <ul>
              <li>
                <a href="/#products">Tất cả điện thoại</a>
              </li>
              <li>
                <Link to="/order-lookup">Tra cứu đơn hàng</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Về cửa hàng">
            <h2>Về cửa hàng</h2>
            <ul>
              <li>
                <Link to="/about">Giới thiệu</Link>
              </li>
              <li>
                <Link to="/about#contact">Liên hệ</Link>
              </li>
            </ul>
          </nav>
          <div>
            <h2>Hỗ trợ khách hàng</h2>
            <a className="footer-hotline" href={`tel:${STORE_CONTACT.hotline}`}>
              {STORE_CONTACT.hotlineDisplay}
            </a>
            <p>{STORE_CONTACT.hours}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 QN-Mobiles</span>
          <span>Smartphone chính hãng · Giao hàng toàn quốc</span>
        </div>
      </div>
    </footer>
  );
}
