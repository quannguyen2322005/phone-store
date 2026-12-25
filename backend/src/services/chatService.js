const Brand = require("../models/Brand");
const Product = require("../models/Product");
const { httpError } = require("../utils/httpError");
const { aiReply } = require("./chatAiService");

// Chatbot: dùng Gemini khi CHAT_AI_ENABLED=true (xem chatAiService); nếu không, hoặc khi Gemini lỗi,
// trả lời theo luật: câu hỏi thường gặp và tìm sản phẩm trong catalog.
// Thông tin liên hệ giữ đồng bộ với frontend/src/utils/store.js.
const STORE = {
  hotline: "0969 733 146",
  hours: "8:00–22:00 mỗi ngày",
};

const MAX_MESSAGE_LENGTH = 500;
const MAX_PRODUCTS = 3;

// Bỏ dấu, đổi đ thành d, chữ thường: so khớp được cả khi khách gõ không dấu.
function normalize(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Thứ tự quan trọng: intent đứng trước được ưu tiên khi một câu khớp nhiều nhóm.
const INTENTS = [
  {
    id: "order",
    keywords: ["don hang", "tra cuu", "ma don", "kiem tra don", "don cua toi", "don cua minh", "trang thai don"],
    reply:
      "Bạn có thể tra cứu đơn bằng mã đơn và số điện thoại đặt hàng tại trang Tra cứu đơn hàng. Nếu bạn đã đăng nhập, đơn đặt khi đăng nhập nằm trong mục Đơn hàng của tôi.",
    links: [
      { label: "Tra cứu đơn hàng", to: "/order-lookup" },
      { label: "Đơn hàng của tôi", to: "/orders" },
    ],
  },
  {
    id: "cancel",
    keywords: ["huy don", "huy hang", "muon huy"],
    reply:
      "Khách đã đăng nhập có thể tự hủy đơn khi đơn còn chờ xác nhận và chưa thanh toán, trong mục Đơn hàng của tôi. Các trường hợp khác, vui lòng gọi hotline " +
      STORE.hotline +
      " để được hỗ trợ.",
    links: [{ label: "Đơn hàng của tôi", to: "/orders" }],
  },
  {
    id: "payment",
    keywords: ["thanh toan", "chuyen khoan", "qr", "cod", "tien mat", "tra tien", "tra bang"],
    reply:
      "Cửa hàng nhận thanh toán khi nhận hàng (COD) hoặc chuyển khoản QR. Với chuyển khoản, sau khi đặt hàng sẽ có mã QR điền sẵn số tiền và nội dung chuyển khoản là mã đơn. Cửa hàng xác nhận khi nhận được tiền.",
  },
  {
    id: "shipping",
    keywords: ["giao hang", "ship", "van chuyen", "bao lau", "phi giao", "phi ship", "nhan hang", "lay hang"],
    reply:
      "Cửa hàng giao tận nơi hoặc bạn có thể nhận tại cửa hàng khi đặt hàng. Thời gian giao phụ thuộc khu vực; bạn có thể gọi " +
      STORE.hotline +
      " để biết thêm.",
  },
  {
    id: "return",
    keywords: ["doi tra", "tra hang", "hoan tien", "doi may", "doi hang", "tra lai"],
    reply:
      "Vui lòng liên hệ hotline " +
      STORE.hotline +
      " trong giờ " +
      STORE.hours +
      " để được hướng dẫn đổi trả. Hãy chuẩn bị mã đơn và sản phẩm cần đổi.",
  },
  {
    id: "warranty",
    keywords: ["bao hanh", "hu", "loi may", "sua may", "sua chua"],
    reply:
      "Sản phẩm có chính sách bảo hành theo nhà sản xuất. Để kiểm tra hoặc yêu cầu bảo hành, vui lòng gọi hotline " +
      STORE.hotline +
      " và cung cấp mã đơn.",
  },
  {
    id: "contact",
    keywords: ["dia chi", "o dau", "hotline", "lien he", "so dien thoai", "gio mo cua", "gio lam viec", "mo cua"],
    reply: "Bạn có thể gọi hotline " + STORE.hotline + " (" + STORE.hours + ") hoặc nhắn tin qua Zalo của cửa hàng.",
    links: [{ label: "Giới thiệu cửa hàng", to: "/about" }],
  },
  {
    id: "thanks",
    keywords: ["cam on", "thank", "cảm ơn"],
    reply: "Cảm ơn bạn đã ghé QN-Mobiles. Nếu cần thêm gì, cứ hỏi mình nhé!",
  },
  {
    id: "greeting",
    keywords: ["xin chao", "chao shop", "chao ban", "alo", "hello", "hi", "chao"],
    reply:
      "Chào bạn, mình là trợ lý của QN-Mobiles. Bạn cần hỏi về giao hàng, thanh toán, đổi trả, bảo hành hay muốn tìm điện thoại nào?",
  },
];

const ADVICE_WORDS = ["tu van", "goi y", "nen mua", "chon may", "may nao", "dien thoai nao", "mua"];
const PRODUCT_WORDS = ["dien thoai", "may", "gia", "iphone", "samsung", "xiaomi", "oppo", "vivo", "pixel", "oneplus"];
const STOP_WORDS = new Set([
  "toi",
  "minh",
  "ban",
  "co",
  "la",
  "gi",
  "nao",
  "the",
  "cho",
  "voi",
  "mot",
  "cai",
  "em",
  "anh",
  "chi",
  "shop",
  "tu",
  "van",
  "goi",
  "y",
  "nen",
  "mua",
  "may",
  "dien",
  "thoai",
  "gia",
  "duoi",
  "khoang",
  "tam",
  "tren",
  "muon",
  "can",
  "hoi",
  "xem",
  "tim",
]);

function matchIntent(normalized) {
  // Khớp theo cụm từ, có ranh giới từ để "hi" không khớp trong "thi" hay "chi".
  const padded = ` ${normalized} `;
  return INTENTS.find((intent) => intent.keywords.some((keyword) => padded.includes(` ${keyword} `)));
}

// Ngân sách: "dưới 10 triệu", "10tr", "khoảng 15 triệu" -> giới hạn giá bán tối đa.
function parseBudget(normalized) {
  const match = normalized.match(/(\d+(?:[.,]\d+)?)\s*(tr|trieu)\b/);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 1000000) : null;
}

// Tìm trong bộ nhớ trên tên và hãng đã bỏ dấu, để khách gõ không dấu vẫn ra kết quả.
// Catalog của cửa hàng nhỏ nên cách này đủ nhanh; nếu catalog lớn cần chuyển sang chỉ mục tìm kiếm.
async function searchProducts(normalized) {
  const brands = await Brand.find({ active: true }).lean();
  const matchedBrand = brands.find(
    (brand) => normalized.includes(normalize(brand.label)) || normalized.includes(brand.code.toLowerCase()),
  );
  const budget = parseBudget(normalized);
  const tokens = normalized
    .replace(/(\d+(?:[.,]\d+)?)\s*(tr|trieu)\b/g, " ")
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token) && !/^\d+$/.test(token));
  // Không có từ khóa, hãng hay ngân sách thì không tìm (tránh trả về toàn bộ catalog).
  if (!matchedBrand && !budget && !tokens.length) return { products: [], askedBrandOrBudget: false };

  const candidates = await Product.find({}, { name: 1, brand: 1, salePrice: 1, images: 1, featured: 1 }).lean();
  const products = candidates
    .filter((product) => !matchedBrand || product.brand === matchedBrand.code)
    .filter((product) => budget === null || product.salePrice <= budget)
    .filter((product) => {
      if (!tokens.length) return true;
      const haystack = normalize(`${product.name} ${product.brand}`);
      return tokens.some((token) => haystack.includes(token));
    })
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.salePrice - b.salePrice)
    .slice(0, MAX_PRODUCTS);
  return {
    products: products.map((product) => ({
      id: String(product._id),
      name: product.name,
      price: product.salePrice,
      image: product.images?.[0] || "",
    })),
    askedBrandOrBudget: Boolean(matchedBrand || budget),
  };
}

function hasProductIntent(normalized) {
  return (
    ADVICE_WORDS.some((word) => normalized.includes(word)) ||
    PRODUCT_WORDS.some((word) => normalized.includes(word)) ||
    parseBudget(normalized) !== null
  );
}

const FALLBACK_REPLY =
  "Mình chưa hiểu câu hỏi này. Bạn có thể hỏi về giao hàng, thanh toán, đổi trả, bảo hành, hoặc nhập tên điện thoại bạn quan tâm (ví dụ: iPhone, Samsung dưới 10 triệu).";

// Chính sách gửi cho Gemini lấy từ chính các câu trả lời theo luật, để hai chế độ nói cùng một nội dung.
const POLICIES = [
  `Hotline: ${STORE.hotline}. Giờ làm việc: ${STORE.hours}. Có Zalo của cửa hàng.`,
  ...INTENTS.filter((intent) => !["thanks", "greeting"].includes(intent.id)).map((intent) => `- ${intent.reply}`),
].join("\n");

async function reply(message, history) {
  const text = typeof message === "string" ? message.trim() : "";
  if (!text) throw httpError(400, "Vui lòng nhập tin nhắn.");
  if (text.length > MAX_MESSAGE_LENGTH) throw httpError(400, `Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự.`);

  const normalized = normalize(text);
  const intent = matchIntent(normalized);

  const ai = await aiReply({ text, history, policies: POLICIES });
  if (ai) {
    // Giữ các liên kết hữu ích (tra cứu đơn, đơn của tôi...) khi câu hỏi khớp nhóm có liên kết.
    return { ...ai, links: intent?.links || [] };
  }

  // Câu hỏi về sản phẩm (có từ khóa sản phẩm, hãng hoặc ngân sách) được ưu tiên hơn các câu chung chung.
  if (!intent || (hasProductIntent(normalized) && intent.id !== "order" && intent.id !== "cancel")) {
    const { products, askedBrandOrBudget } = await searchProducts(normalized);
    if (products.length) {
      return {
        reply: "Mình tìm được một số điện thoại phù hợp với bạn:",
        products,
        links: [],
      };
    }
    // Khách hỏi đúng hãng hoặc ngân sách mà không có máy nào khớp: nói rõ thay vì trả lời chung chung.
    if (askedBrandOrBudget) {
      return {
        reply:
          "Hiện cửa hàng chưa có điện thoại phù hợp với yêu cầu này. Bạn thử tăng ngân sách hoặc xem toàn bộ sản phẩm tại trang chủ nhé.",
        products: [],
        links: [{ label: "Xem tất cả sản phẩm", to: "/" }],
      };
    }
  }

  if (intent) {
    return { reply: intent.reply, products: [], links: intent.links || [] };
  }
  return { reply: FALLBACK_REPLY, products: [], links: [] };
}

module.exports = { reply, normalize, matchIntent, parseBudget };
