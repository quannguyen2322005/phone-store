import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { api } from "../../services/api.js";

const stars = (count) => "★".repeat(count) + "☆".repeat(5 - count);
const dateText = (value) => new Date(value).toLocaleDateString("vi-VN");

// Đánh giá sản phẩm: ai cũng đọc được; chỉ khách đã mua và nhận hàng mới gửi được (máy chủ kiểm tra).
export default function ProductReviews({ productId }) {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState({ text: "", error: false });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(
    async (page = 1) => {
      const result = await api.getProductReviews(productId, { page, limit: 10 });
      setData((current) =>
        page === 1 || !current ? result : { ...result, reviews: [...current.reviews, ...result.reviews] },
      );
    },
    [productId],
  );

  useEffect(() => {
    load(1).catch(() => setData({ reviews: [], summary: { average: 0, count: 0 }, pagination: { page: 1, pages: 1 } }));
  }, [load]);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ text: "", error: false });
    try {
      await api.createProductReview(productId, { rating: Number(rating), comment: comment.trim() });
      setComment("");
      setMessage({ text: "Cảm ơn bạn đã đánh giá.", error: false });
      await load(1);
    } catch (requestError) {
      setMessage({ text: requestError.message, error: true });
    } finally {
      setSubmitting(false);
    }
  }

  if (!data) return null;
  const { summary, reviews, pagination } = data;

  return (
    <section className="product-reviews" aria-labelledby="product-reviews-title">
      <h2 id="product-reviews-title">Đánh giá sản phẩm</h2>
      <p className="review-summary">
        {summary.count ? (
          <>
            <strong>{summary.average.toFixed(1)}</strong> / 5 · {summary.count} đánh giá
          </>
        ) : (
          "Chưa có đánh giá nào."
        )}
      </p>
      {reviews.map((review) => (
        <article className="review-item" key={review.id}>
          <div>
            <span className="review-stars" aria-label={`${review.rating} sao`}>
              {stars(review.rating)}
            </span>{" "}
            <strong>{review.author}</strong> <small>{dateText(review.createdAt)}</small>
          </div>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}
      {pagination.page < pagination.pages && (
        <button className="button secondary" type="button" onClick={() => load(pagination.page + 1)}>
          Xem thêm đánh giá
        </button>
      )}
      {token ? (
        <form className="review-form" onSubmit={submit}>
          <h3>Viết đánh giá</h3>
          <label htmlFor="review-rating">Số sao</label>
          <select id="review-rating" value={rating} onChange={(event) => setRating(event.target.value)}>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {stars(value)} ({value})
              </option>
            ))}
          </select>
          <label htmlFor="review-comment">Nhận xét (tùy chọn)</label>
          <textarea
            id="review-comment"
            maxLength="1000"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Đang gửi..." : "Gửi đánh giá"}
          </button>
          <p className="review-hint">Chỉ khách đã mua và nhận sản phẩm này mới gửi được đánh giá.</p>
          {message.text && (
            <p role="status" className={message.error ? "field-error" : "review-hint"}>
              {message.text}
            </p>
          )}
        </form>
      ) : (
        <p className="review-hint">
          <Link to="/login">Đăng nhập</Link> để đánh giá sản phẩm đã mua.
        </p>
      )}
    </section>
  );
}
