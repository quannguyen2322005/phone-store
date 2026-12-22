import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/Footer.jsx";
import { STORE_CONTACT } from "../../utils/store.js";
import { useCartCount } from "../../hooks/useCartCount.js";
import { useBrands } from "../../hooks/useBrands.js";

const HERO_IMAGES = [
  { src: "/images/products-optimized/iphone-17-pro-max.webp", alt: "iPhone 17 Pro Max", className: "is-main" },
  { src: "/images/products-optimized/samsung-galaxy-s25-ultra.webp", alt: "Samsung Galaxy S25 Ultra", className: "is-top" },
  { src: "/images/products-optimized/google-pixel-9-pro.webp", alt: "Google Pixel 9 Pro", className: "is-bottom" },
];

const VALUES = [
  {
    title: "Chính hãng",
    text: "Sản phẩm nhập đúng model, đúng phiên bản bán ra. Tên máy và thông số hiển thị đầy đủ trên từng trang sản phẩm.",
    icon: "M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z",
  },
  {
    title: "Giá minh bạch",
    text: "Giá bán và giá gốc hiển thị theo từng phiên bản dung lượng và màu. Không phát sinh phí ẩn ngoài giá đã ghi.",
    icon: "M4 7h16M4 12h10M4 17h7",
  },
  {
    title: "Bảo hành rõ ràng",
    text: "Áp dụng chính sách bảo hành của nhà sản xuất. Mã đơn và phiếu mua giúp việc kiểm tra nhanh hơn.",
    icon: "M9 12l2 2 4-4M12 21a9 9 0 110-18 9 9 0 010 18z",
  },
  {
    title: "Tư vấn trước và sau mua",
    text: "Chọn máy theo nhu cầu, theo ngân sách hoặc hỏi nhanh qua chat. Sau khi nhận máy vẫn có người hỗ trợ.",
    icon: "M4 5h16v11H8l-4 4V5z",
  },
];

const STEPS = [
  { title: "Chọn máy và phiên bản", text: "Lọc theo hãng, giá hoặc tìm theo tên. Chọn dung lượng và màu bạn muốn." },
  { title: "Chọn cách nhận hàng", text: "Giao tận nơi, hoặc nhận trực tiếp tại cửa hàng. Điền thông tin người nhận." },
  { title: "Thanh toán", text: "Thanh toán khi nhận hàng (COD) hoặc chuyển khoản QR với nội dung là mã đơn." },
  { title: "Theo dõi đơn", text: "Xem trạng thái trong Đơn hàng của tôi, hoặc tra cứu bằng mã đơn và số điện thoại." },
];

function Icon({ path }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AboutPage({ onOpenCart }) {
  const brands = useBrands();
  return (
    <div className="about-page">
      <SiteHeader cartCount={useCartCount()} onOpenCart={onOpenCart} />
      <main className="about-main">
        <section className="about-hero" aria-labelledby="about-title">
          <div className="about-hero-copy">
            <span className="about-eyebrow">Về QN-Mobiles</span>
            <h1 id="about-title">Điện thoại chính hãng, tư vấn rõ ràng.</h1>
            <p>
              QN-Mobiles bán điện thoại chính hãng với giá và thông tin phiên bản minh bạch. Bạn có thể tự chọn máy, hoặc
              nhắn cửa hàng để được tư vấn trước khi mua.
            </p>
            <div className="about-actions">
              <Link className="button" to="/">
                Xem điện thoại
              </Link>
              <a className="about-link" href="#contact">
                Liên hệ tư vấn →
              </a>
            </div>
          </div>
          <div className="about-collage">
            {HERO_IMAGES.map((image, index) => (
              <figure key={image.src} className={`about-shot ${image.className}`}>
                <img
                  src={image.src}
                  alt={image.alt}
                  width="400"
                  height="400"
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                />
              </figure>
            ))}
          </div>
        </section>

        {brands.length > 0 && (
          <section className="about-brands" aria-label="Các hãng đang bán">
            <span>Đang bán các hãng</span>
            <ul>
              {brands.map(([code, label]) => (
                <li key={code}>
                  <a href={`/?brand=${encodeURIComponent(code)}#products`}>{label}</a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="about-section" aria-labelledby="about-values">
          <div className="about-section-head">
            <span className="about-eyebrow">Cam kết</span>
            <h2 id="about-values">Mua điện thoại nên đơn giản</h2>
          </div>
          <div className="about-values">
            {VALUES.map((value) => (
              <article className="about-value" key={value.title}>
                <span className="about-value-icon">
                  <Icon path={value.icon} />
                </span>
                <h3>{value.title}</h3>
                <p>{value.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about-section about-steps-section" aria-labelledby="about-steps">
          <div className="about-section-head">
            <span className="about-eyebrow">Quy trình</span>
            <h2 id="about-steps">Bốn bước để có máy trong tay</h2>
          </div>
          <ol className="about-steps">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="about-step-number">{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="about-contact" id="contact" aria-labelledby="about-contact-title">
          <div className="about-contact-copy">
            <span className="about-eyebrow">Liên hệ</span>
            <h2 id="about-contact-title">Cần tư vấn hoặc đặt hàng?</h2>
            <p>Gọi hoặc nhắn Zalo, cửa hàng sẽ hỗ trợ bạn chọn máy và trả lời các câu hỏi về đơn hàng.</p>
          </div>
          <dl className="about-contact-info">
            <div>
              <dt>Hotline / Zalo</dt>
              <dd>
                <a href={`tel:+84${STORE_CONTACT.hotline.slice(1)}`}>Quân Nguyễn: {STORE_CONTACT.hotlineDisplay}</a>
              </dd>
            </div>
            <div>
              <dt>Giờ làm việc</dt>
              <dd>08:00 – 22:00 hàng ngày</dd>
            </div>
            <div>
              <dt>Địa chỉ</dt>
              <dd>{STORE_CONTACT.address}</dd>
            </div>
          </dl>
          <div className="about-contact-actions">
            <a className="button" href={STORE_CONTACT.zaloUrl} target="_blank" rel="noreferrer">
              Nhắn Zalo
            </a>
            <a className="about-contact-call" href={`tel:+84${STORE_CONTACT.hotline.slice(1)}`}>
              Gọi {STORE_CONTACT.hotlineDisplay}
            </a>
            <a
              className="about-contact-call"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE_CONTACT.mapQuery)}`}
              target="_blank"
              rel="noreferrer"
            >
              Chỉ đường trên Google Maps
            </a>
          </div>
          <div className="about-map">
            <iframe
              title={`Bản đồ cửa hàng: ${STORE_CONTACT.address}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(STORE_CONTACT.mapQuery)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
