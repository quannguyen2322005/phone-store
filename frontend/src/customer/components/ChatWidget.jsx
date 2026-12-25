import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api.js";
import { money } from "../../utils/format.js";

const QUICK_REPLIES = ["Giao hàng", "Thanh toán", "Đổi trả", "Bảo hành", "Tư vấn chọn máy"];
const WELCOME = {
  role: "bot",
  text: "Chào bạn, mình là trợ lý của QN-Mobiles. Bạn cần hỏi gì ạ?",
};
const ERROR_TEXT = "Không gửi được tin nhắn. Vui lòng thử lại sau.";
const HISTORY_LIMIT = 10;

// Lịch sử gửi kèm để trợ lý hiểu ngữ cảnh; bỏ lời chào mặc định và thông báo lỗi.
function toHistory(messages) {
  return messages
    .filter((message) => message !== WELCOME && !message.failed)
    .slice(-HISTORY_LIMIT)
    .map((message) => ({ role: message.role === "user" ? "user" : "assistant", text: message.text }));
}

// Khung chat hỗ trợ khách: máy chủ trả lời (Gemini hoặc theo luật), có gợi ý sản phẩm và liên kết.
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open]);

  async function send(text) {
    const message = text.trim();
    if (!message || sending) return;
    setInput("");
    setSending(true);
    const history = toHistory(messages);
    setMessages((list) => [...list, { role: "user", text: message }]);
    try {
      const result = await api.sendChatMessage(message, history);
      setMessages((list) => [
        ...list,
        { role: "bot", text: result.reply, products: result.products || [], links: result.links || [] },
      ]);
    } catch {
      setMessages((list) => [...list, { role: "bot", text: ERROR_TEXT, products: [], links: [], failed: true }]);
    } finally {
      setSending(false);
    }
  }

  function onSubmit(event) {
    event.preventDefault();
    send(input);
  }

  return (
    <div className="chat-widget">
      {open && (
        <section className="chat-panel" role="dialog" aria-label="Chat hỗ trợ QN-Mobiles">
          <header className="chat-head">
            <strong>Hỗ trợ khách hàng</strong>
            <button className="chat-close" type="button" aria-label="Đóng chat" onClick={() => setOpen(false)}>
              ×
            </button>
          </header>

          <div className="chat-messages" ref={listRef} aria-live="polite">
            {messages.map((message, index) => (
              <div className={`chat-message is-${message.role}`} key={index}>
                <p>{message.text}</p>
                {message.products?.length > 0 && (
                  <ul className="chat-products">
                    {message.products.map((product) => (
                      <li key={product.id}>
                        <Link to={`/product/${product.id}`} onClick={() => setOpen(false)}>
                          {product.image && <img src={api.assetUrl(product.image)} alt="" width="44" height="44" />}
                          <span>
                            <strong>{product.name}</strong>
                            <small>Từ {money(product.price)}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {message.links?.length > 0 && (
                  <div className="chat-links">
                    {message.links.map((link) => (
                      <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && <p className="chat-typing">Đang trả lời...</p>}
          </div>

          <div className="chat-quick" aria-label="Câu hỏi gợi ý">
            {QUICK_REPLIES.map((label) => (
              <button key={label} type="button" onClick={() => send(label)} disabled={sending}>
                {label}
              </button>
            ))}
          </div>

          <form className="chat-form" onSubmit={onSubmit}>
            <label className="visually-hidden" htmlFor="chat-input">
              Nhập câu hỏi
            </label>
            <input
              id="chat-input"
              value={input}
              maxLength={500}
              placeholder="Nhập câu hỏi, ví dụ: iPhone dưới 10 triệu"
              onChange={(event) => setInput(event.target.value)}
            />
            <button className="button small" type="submit" disabled={sending || !input.trim()}>
              Gửi
            </button>
          </form>
        </section>
      )}

      <button
        className="chat-launcher"
        type="button"
        aria-expanded={open}
        aria-label={open ? "Thu gọn chat" : "Mở chat hỗ trợ"}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          "×"
        ) : (
          <>
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M4 5h16v11H8l-4 4V5z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="chat-launcher-label">Chat</span>
          </>
        )}
      </button>
    </div>
  );
}
