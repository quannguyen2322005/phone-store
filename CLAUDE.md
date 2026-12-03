# Ghi nhớ dự án QN-Mobiles

Đọc file này trước khi sửa code. Các ghi chú phải mô tả code đang có; không dựng cấu trúc hoặc tính năng theo kế hoạch cũ.

## Tổng quan

QN-Mobiles là cửa hàng điện thoại tiếng Việt. Backend là Express 4, Mongoose 8 và MongoDB; frontend là React 19, React Router 7, Vite 6. Trang Admin dùng Mantine 8 và được tải riêng. Node.js tối thiểu 24.

## Cấu trúc hiện tại

```text
backend/
├── server.js                 # khởi động, cấu hình Admin ban đầu
├── start-local.ps1           # build frontend và chạy local trên Windows
├── src/
│   ├── app.js                # cấu hình Express, mount route và xử lý lỗi
│   ├── config/               # đọc env và kết nối MongoDB
│   ├── routes/               # khai báo endpoint
│   ├── controllers/          # nhận request và trả response
│   ├── services/             # nghiệp vụ auth, sản phẩm, đơn hàng, admin
│   ├── models/               # schema Mongoose
│   ├── middleware/           # xác thực JWT, quyền Admin, validate, rate limit
│   └── utils/                # async handler và HTTP error
└── test/                     # API tests và xử lý lỗi

frontend/
├── css/styles.css            # giao diện khu vực khách: @import các file trong css/parts/ theo thứ tự (đừng đảo)
└── src/
    ├── main.jsx              # entrypoint React
    ├── app/App.jsx           # route và orchestration chung
    ├── customer/pages/       # trang khách
    ├── customer/components/  # UI khách dùng lại
    ├── admin/pages/          # trang quản trị
    ├── admin/components/     # UI Admin dùng lại
    ├── admin/hooks/          # nghiệp vụ trạng thái dashboard Admin
    ├── services/api.js       # lời gọi HTTP tập trung
    ├── context/AuthContext.jsx
    ├── hooks/                # cart, catalog và cart count
    ├── utils/                # localStorage, format, ảnh, dữ liệu cửa hàng
    └── test/                 # Vitest/Testing Library
```

## Cách chạy

- Tạo `backend/.env` từ `backend/.env.example`; đặt `MONGODB_URI`, `JWT_SECRET` riêng, `ADMIN_EMAIL` và `ADMIN_PASSWORD` (ít nhất 12 ký tự). `CLIENT_ORIGINS` là danh sách origin phân tách bằng dấu phẩy.
- Tạo frontend env từ `frontend/.env.example` khi cần cấu hình `VITE_API_BASE_URL` hoặc thông tin ngân hàng. Điền đủ `VITE_BANK_ID`, `VITE_BANK_ACCOUNT`, `VITE_BANK_ACCOUNT_NAME` thì trang đặt hàng thành công hiện mã VietQR (ảnh từ img.vietqr.io) với số tiền và mã đơn điền sẵn; thiếu thì chỉ hiện `VITE_BANK_INFO` dạng chữ.
- Trang chủ tải cùng gói chính; các trang khách khác được tách file (`lazy`) và hiệu ứng dùng `LazyMotion` + `m.*` (không dùng `motion.*`, chế độ `strict` sẽ báo lỗi).
- Cài dependency bằng `npm ci` riêng trong `backend/` và `frontend/`.
- Chạy toàn bộ local trên Windows từ `backend/`: `npm run start:local`. Script build frontend, rồi phục vụ web/API tại `http://localhost:5000`; health endpoint là `/api/health`.
- Chạy Vite riêng bằng `npm run dev` trong `frontend/`; API cần chạy ở cổng 5000.

## Hành vi/API hiện tại

- Auth: đăng ký khách, đăng nhập, xác minh phiên qua `/api/auth/me`. JWT được lưu ở localStorage; quyền Admin được xác minh ở backend.
- Sản phẩm: xem/lọc/tìm kiếm/phân trang công khai; CRUD và nạp dữ liệu mẫu dành cho Admin. Không có model Brand riêng; `Product.brand` là enum.
- Giỏ hàng và yêu thích ở localStorage. Khi kiểm tra giỏ/đặt hàng, server là nguồn tin cậy cho giá và tồn kho.
- Đặt đơn công khai; server tính tổng và trừ kho. Nếu request có token hợp lệ, đơn được gắn `Order.user` (khách vãng lai và token sai vẫn đặt được, `user` là `null`). Tra cứu bằng mã đơn và số điện thoại. Admin xem đơn, cập nhật trạng thái/thanh toán; hủy đơn hoàn kho một lần.
- Khách đã đăng nhập xem đơn của chính mình tại `/orders` (API `GET /api/orders/mine`, có phân trang) và tự hủy đơn còn `pending`, chưa thanh toán (`POST /api/orders/mine/:id/cancel`, dùng chung logic hủy/hoàn kho của Admin). Đơn đặt trước khi có tính năng này hoặc khi chưa đăng nhập chỉ tra cứu được bằng mã đơn.
- Yêu thích lưu ở localStorage qua hook `useFavorites` (đồng bộ header, các trang và các tab); xem tại `/favorites`.
- Admin tải ảnh sản phẩm trong form sản phẩm: trình duyệt cắt viền, căn giữa trên nền trắng 800×800 và nén WebP rồi gửi `POST /api/products/images` (body ảnh thô, tối đa 2MB, kiểm tra chữ ký JPG/PNG/WebP). Ảnh lưu trong MongoDB (model `ImageAsset`, vì ổ đĩa Render không bền) và phục vụ công khai qua `GET /api/images/:id` (cache lâu dài, không tính rate limit). Ảnh bị gỡ khỏi sản phẩm hoặc thuộc sản phẩm đã xóa sẽ bị xóa nếu không còn sản phẩm nào dùng; mỗi lần tải ảnh mới, ảnh mồ côi quá 24 giờ cũng được dọn.
- Vai trò hiện có là `customer` và `admin`. Chưa có cổng thanh toán hoặc quản lý staff.
- Ảnh sản phẩm nằm ở `frontend/public/images/products-optimized/` (bản 800px và `-400` cho srcset), tạo bằng `npm run optimize:images` từ ảnh gốc trong `public/images/products/`. `Product.images` lưu đường dẫn tới ảnh đã tối ưu.
- Dữ liệu và trạng thái cụ thể xem trong `backend/src/models/` và routes/services; không dựa vào mô hình tương lai trong ghi chú cũ.

## Quy ước làm việc

- Giữ nguyên hành vi hiện có khi refactor; tiếng Anh cho tên code, tiếng Việt cho nội dung giao diện.
- Frontend gọi API qua `src/services/api.js`; backend theo lớp route → controller → service → model.
- Đưa secret vào env, không commit `.env`, không in secret/token/mật khẩu ra log.
- Không thêm dependency nếu chưa được hỏi. Không đổi schema, API hoặc luồng người dùng ngoài yêu cầu.
- Khi yêu cầu chia theo bước, chỉ làm bước đã được duyệt và dừng báo cáo ở cuối bước.

## Kiểm tra

Trong `backend/`: `npm run lint`, `npm test`, `npm run build`, `npm run format`.

Bảo trì database (`backend/`): `npm run db:maintain` chỉ báo cáo (Admin khác `ADMIN_EMAIL`, đơn chưa có mã, sản phẩm vi phạm giới hạn schema, tên trùng không phân biệt hoa thường, index cần đồng bộ); `npm run db:maintain -- --apply` mới ghi: chuyển Admin cũ thành `customer`, cấp mã cho đơn cũ, `syncIndexes` (tạo index thiếu, bỏ index không còn trong schema). Chạy lại nhiều lần vẫn an toàn; dùng cùng `MONGODB_URI` của môi trường cần bảo trì.
Trong `frontend/`: `npm run lint`, `npm test`, `npm run build`, `npm run format`.

Backend API tests cần MongoDB local. Chúng chỉ cho phép kết nối `localhost` hoặc `127.0.0.1`, dùng database `qn_mobiles_node_test` và xóa database này khi chạy; tuyệt đối không chạy test với database production.
