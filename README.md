# ANT Cinema – Website đặt vé xem phim

Bài tập lớn cuối kỳ môn Lập trình Web – **Đề 1: Đặt vé xem phim**.
Ứng dụng full-stack: **React + Vite** (client), **Node.js + Express** (server), **MongoDB Atlas** (cơ sở dữ liệu).

Nhóm **TNA** gồm 3 thành viên:

| Thành viên | Vai trò chính |
| --- | --- |
| Bàn Nam Tuấn (TV1) | Xác thực, tài khoản, đặt vé và giữ ghế |
| Nguyễn Thế Nam (TV2) | Phim, phòng chiếu, dữ liệu mẫu, giao diện khách |
| Dư Tuấn Anh (TV3) | Suất chiếu, thống kê, tìm kiếm và lọc, trang quản trị, combo, check-in vé |

> Điền họ tên đầy đủ, mã sinh viên và % đóng góp thật của từng người vào báo cáo PDF.

---

## 1. Chức năng

**Khách (chưa đăng nhập)**
- Xem phim đang chiếu và sắp chiếu, tìm theo tên, lọc theo thể loại và ngày chiếu, phân trang ở server.
- Xem chi tiết phim: trailer YouTube nhúng, thời lượng, các suất chiếu theo ngày.
- Xem lịch chiếu, bảng giá vé, khuyến mãi. Đăng ký, đăng nhập, quên mật khẩu bằng OTP email.

**Thành viên**
- Chọn suất, chọn ghế trên sơ đồ phòng (ghế thường, VIP, ghế đã bán có màu khác nhau, tối đa 8 ghế mỗi lần).
- Giữ ghế 5 phút có đồng hồ đếm ngược. Hết giờ thì bỏ chọn ghế và quay về trang chủ.
- Chọn combo, áp mã giảm giá, xem tổng tiền, xác nhận đặt vé.
- Xem lịch sử vé, vé có mã QR, hủy vé trước giờ chiếu 2 tiếng. Cập nhật hồ sơ.
- Ghế đã bán cập nhật theo thời gian thực bằng Socket.IO.

**Admin**
- Quản lý phim, phòng chiếu (số hàng, số ghế mỗi hàng, hàng VIP), suất chiếu (chặn chồng giờ trong cùng phòng), combo, mã giảm giá.
- Thống kê doanh thu theo phim và theo ngày (Aggregation Pipeline), kèm biểu đồ.
- Check-in vé tại rạp bằng quét QR hoặc nhập mã.

---

## 2. Công nghệ

| Lớp | Công nghệ |
| --- | --- |
| Client | React, Vite, React Router, Redux Toolkit, Context API, Axios, Tailwind CSS + CSS riêng, Socket.IO client, `qrcode.react`, `html5-qrcode` |
| Server | Node.js (ES Modules), Express 5, Mongoose, Joi, JWT, bcryptjs, Multer, node-cron, Socket.IO, Nodemailer, express-rate-limit |
| Cơ sở dữ liệu | MongoDB Atlas (transaction, index, Aggregation Pipeline) |
| Kiểm thử | `node --test` (server), Vitest (client) |

---

## 3. Cấu trúc thư mục

```
TNA_LTW_CuoiKy/
├── client/
│   └── src/
│       ├── components/    # component dùng lại (SeatMap, MovieCard, FilterBar, BarChart...)
│       ├── context/       # AuthContext, ThemeContext
│       ├── hooks/         # useFetch, useDebounce, useCountdown, useSeatMap, useAuth...
│       ├── layouts/       # MainLayout, AdminLayout (dùng <Outlet />)
│       ├── pages/         # các trang, pages/admin cho quản trị
│       ├── services/      # gọi API (api.js là axios dùng chung)
│       ├── store/         # Redux Toolkit (bookingSlice)
│       └── App.jsx        # định nghĩa route
└── server/
    ├── app.js, server.js
    └── src/
        ├── routes/        # bảng chỉ đường theo tài nguyên
        ├── controllers/   # nhận request, trả response
        ├── services/      # luật nghiệp vụ
        ├── repositories/  # truy vấn MongoDB
        ├── models/        # schema Mongoose
        ├── validators/    # schema Joi
        ├── middlewares/   # auth, validate, rateLimiter, upload, errorHandler
        ├── jobs/          # job dọn ghế hết hạn giữ
        ├── scripts/       # seed, importMovies, seedShowtimes, checkRevenue...
        └── config/        # database, socket, hằng số đặt vé
```

Một request đi qua: `route → middleware (xác thực, phân quyền, kiểm tra dữ liệu) → controller → service → repository → model → MongoDB`.

---

## 4. Yêu cầu trước khi chạy

- Node.js 20 trở lên và npm.
- Tài khoản **MongoDB Atlas** (hoặc MongoDB local chạy replica set, xem ghi chú bên dưới).
- (Tuỳ chọn) khóa **TMDB API** để nạp phim mẫu: tạo tại https://www.themoviedb.org/settings/api.

> Đặt vé, hủy vé và hủy suất dùng **transaction** của MongoDB. Atlas hỗ trợ sẵn. Với MongoDB local, phải chạy như replica set: khởi động `mongod --replSet rs0`, rồi chạy `rs.initiate()` một lần trong `mongosh`.

---

## 5. Cài đặt và chạy

### 5.1. Server

```bash
cd server
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Mở `server/.env` và điền giá trị (xem bảng biến môi trường ở mục 6), sau đó:

```bash
npm run dev          # chạy khi phát triển (tự khởi động lại khi sửa code)
# hoặc
npm run start:prod   # chạy bình thường bằng node (dùng khi triển khai)
```

Server chạy ở `http://localhost:3000` (theo `PORT` trong `.env`). Kiểm tra: mở `http://localhost:3000/api/health`, thấy `{"status":"ok"}` là được.

### 5.2. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Trong `client/.env`:

```
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

Mở `http://localhost:5173`. Nếu để trống `VITE_API_URL`, client mặc định gọi `http://localhost:3000/api`.

Các lệnh khác: `npm run build` (đóng gói), `npm run lint`, `npm test`.

---

## 6. Biến môi trường (`server/.env`)

**Không bao giờ commit file `.env`** (đã nằm trong `.gitignore`). Chỉ commit `.env.example`.

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `PORT` | Không | Cổng server. Mặc định 5000 nếu không đặt, nên đặt `3000` cho khớp client |
| `MONGODB_URI` | **Có** | Chuỗi kết nối MongoDB Atlas, ví dụ `mongodb+srv://<user>:<password>@<cluster>/<dbname>` |
| `ACCESS_TOKEN_SECRET` | **Có** | Chuỗi bí mật ký access token. Dùng chuỗi dài, ngẫu nhiên |
| `REFRESH_TOKEN_SECRET` | **Có** | Chuỗi bí mật ký refresh token, **khác** chuỗi trên |
| `ACCESS_TOKEN_EXPIRY` | Không | Hạn access token, ví dụ `15m`, `1d`. Mặc định `1d` |
| `REFRESH_TOKEN_EXPIRY` | Không | Hạn refresh token. Mặc định `7d` |
| `CLIENT_ORIGIN` | Không | Địa chỉ client cho CORS, nhiều địa chỉ cách nhau bằng dấu phẩy. Mặc định `http://localhost:5173` |
| `EMAIL_VERIFICATION_ENABLED` | Không | `true` thì phải xác thực email bằng OTP khi đăng ký. Để `false` khi demo |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Khi bật email | Cấu hình gửi email OTP |
| `REFRESH_COOKIE_SAME_SITE` | Không | `lax` (mặc định khi chạy local) hoặc `none` (khi client và server khác domain, production) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Khi chạy seed | Tài khoản admin sẽ được tạo |
| `SEED_MEMBER_1_EMAIL`, `SEED_MEMBER_1_PASSWORD` | Khi chạy seed | Thành viên 1 |
| `SEED_MEMBER_2_EMAIL`, `SEED_MEMBER_2_PASSWORD` | Khi chạy seed | Thành viên 2 |
| `TMDB_API_KEY` | Khi nạp phim | Khóa TMDB (khóa v3 hoặc Bearer token) |

Biến `client/.env`: `VITE_API_URL` (địa chỉ API), `VITE_SOCKET_URL` (địa chỉ Socket.IO, mặc định lấy theo API).

---

## 7. Dữ liệu mẫu và tài khoản demo

Chạy **theo đúng thứ tự** sau, trong thư mục `server/`:

```bash
# Bước 1: tạo tài khoản, phòng chiếu, combo mẫu (cần các biến SEED_* trong .env)
npm run seed

# Bước 2: nạp phim từ TMDB (cần TMDB_API_KEY), mặc định ~100 phim phổ biến
node src/scripts/importMovies.js          # thêm phim chưa có
node src/scripts/importMovies.js --dry    # chỉ xem trước, không ghi database
node src/scripts/importMovies.js --update # ghi đè phim đã có

# Bước 3: tạo suất chiếu (7 ngày tới, 5 suất mỗi ngày) và sinh ghế cho từng suất
node src/scripts/seedShowtimes.js
```

Các script đều **chạy lại được** mà không tạo trùng. Chỉ cần chạy **một lần cho mỗi database**: nếu cả nhóm dùng chung một database Atlas thì một người chạy là đủ, những người còn lại chỉ cần `git pull`. Mỗi người dùng database riêng thì tự chạy trên database của mình.

> Phải chạy bước 1 trước bước 3, vì suất chiếu cần có phòng. Suất chiếu chưa có ghế sẽ làm trang chọn ghế báo lỗi 404; `seedShowtimes.js` đã tự sinh ghế bổ sung.

### Tài khoản demo

Tài khoản được tạo từ các biến `SEED_*`. Để thống nhất khi chấm, đặt trong `.env` các giá trị sau trước khi chạy `npm run seed`:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Admin | `admin@antcinema.local` | `Admin@123456` |
| Thành viên 1 | `member1@antcinema.local` | `Member@123456` |
| Thành viên 2 | `member2@antcinema.local` | `Member@123456` |
| Khách | không cần đăng nhập | |

> Đây chỉ là mật khẩu demo. **Không dùng lại** cho môi trường thật, và nếu đã triển khai công khai thì đổi sang mật khẩu khác. Hãy sửa bảng này cho khớp với giá trị bạn thực sự đặt.

### Lệnh hỗ trợ khác

```bash
node src/scripts/checkRevenue.js    # cộng doanh thu trực tiếp từ database, để đối chiếu với trang thống kê
npm run migrate:schema              # chuyển database cũ sang schema mới (chỉ dùng cho database có dữ liệu cũ, hãy sao lưu trước)
npm test                            # chạy test server
```

---

## 8. Danh sách API

Tiền tố `/api`. Mọi lỗi trả JSON `{ success: false, message }`. Lỗi kiểm tra dữ liệu trả thêm `errors: [{ field, message }]`.

Ký hiệu vai trò: **K** = khách, **TV** = thành viên đã đăng nhập, **AD** = admin.

### Xác thực `/auth`

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| POST | `/auth/register` | K | 201, 400, 409 |
| POST | `/auth/login` | K | 200, 400, 401 |
| POST | `/auth/verify-email` | K | 200, 400 |
| POST | `/auth/resend-otp` | K | 200, 429 |
| POST | `/auth/refresh` | K (có cookie refresh) | 200, 401, 409 |
| POST | `/auth/logout` | TV, AD | 200, 401 |
| POST | `/auth/forgot-password` | K | 200 |
| POST | `/auth/verify-reset-otp` | K | 200, 400 |
| POST | `/auth/reset-password` | K | 200, 400 |
| GET | `/auth/me` | TV, AD | 200, 401 |
| GET, PATCH | `/profile`, `/profile/password` | TV, AD | 200, 400, 401 |

### Phim, phòng chiếu, suất chiếu

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| GET | `/movies?search=&genre=&status=&date=&page=&limit=` | K | 200, 400 |
| GET | `/movies/genres` | K | 200 |
| GET | `/movies/:id` | K | 200, 400, 404 |
| POST, PUT, DELETE | `/movies`, `/movies/:id` | AD | 201/200, 400, 401, 403, 404, 409 |
| GET, POST, PUT, DELETE | `/rooms`, `/rooms/:id` | AD | 200/201, 400, 401, 403, 404, 409 |
| GET | `/showtimes?movieId=&roomId=&date=` | K | 200, 400 |
| GET | `/showtimes?includePast=true` | AD (khách gửi tham số này vẫn chỉ thấy suất sắp chiếu) | 200 |
| GET | `/showtimes/:id` | K | 200, 404 |
| GET | `/showtimes/:id/seats` | K | 200, 404 |
| POST | `/showtimes` | AD | 201, 400, 404, **409** (chồng giờ) |
| PUT | `/showtimes/:id` | AD | 200, 400, 404, 409 |
| DELETE | `/showtimes/:id` | AD (hủy suất, hoàn voucher, hủy vé và đơn liên quan) | 200, 404, 409 |

### Đặt vé, vé, combo, mã giảm giá

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| PUT | `/bookings/hold` | TV | 200, 400, **409** (ghế đã bị đặt, kèm `conflictSeats`) |
| GET | `/bookings/:bookingId`, `/:bookingId/seats` | TV (chủ đơn) | 200, 404 |
| PUT | `/bookings/:bookingId/combos` | TV | 200, 400, 409 |
| POST, DELETE | `/bookings/:bookingId/voucher` | TV | 200, 400, 409 |
| POST | `/bookings/:bookingId/confirm` | TV | 200, 409 |
| POST | `/bookings/:bookingId/cancel` | TV | 200, 409 |
| GET | `/bookings/my-tickets` | TV | 200 |
| DELETE | `/bookings/my-tickets/:id` | TV | 200, 404, 409 |
| GET | `/tickets/me` | TV | 200 |
| GET | `/tickets/:ticketId`, `/bookings/:bookingId/tickets` | TV (chủ vé) | 200, 404 |
| PATCH | `/tickets/:ticketId/cancel` | TV (trước giờ chiếu 2 tiếng) | 200, 404, 409 |
| GET | `/tickets/verify/:ticketCode` (tra vé) | AD | 200, 404 |
| PATCH | `/tickets/verify/:ticketCode` (check-in) | AD | 200, 404, **409** (vé đã dùng, đã hủy hoặc suất đã kết thúc) |
| GET | `/combos` (`?all=true` chỉ admin) | K | 200 |
| POST, PUT, DELETE | `/combos`, `/combos/:id` | AD | 201/200, 400, 404, 409 |
| POST | `/vouchers/validate` | TV | 200, 400 |
| GET | `/vouchers/available` | TV | 200 |
| GET, POST, PUT, DELETE | `/vouchers`, `/vouchers/:id` | AD | 200/201, 400, 404 |

### Thống kê và tải ảnh

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| GET | `/stats/revenue?from=YYYY-MM-DD&to=YYYY-MM-DD` | AD | 200, 400, 401, 403 |
| POST | `/uploads` (ảnh JPG, PNG, WebP, tối đa 2 MB) | AD | 201, 400, 401, 403 |
| GET | `/health` | K | 200 |

### Ma trận phân quyền

| Chức năng | Khách | Thành viên | Admin |
| --- | :-: | :-: | :-: |
| Xem phim, suất chiếu, combo | ✓ | ✓ | ✓ |
| Giữ ghế, đặt vé, xem và hủy vé của mình | | ✓ | |
| Quản lý phim, phòng, suất chiếu, combo, voucher | | | ✓ |
| Thống kê doanh thu | | | ✓ |
| Check-in vé | | | ✓ |

Quyền được kiểm tra **ở server** bằng middleware `verifyToken` và `requireRole`, không chỉ ẩn nút trên giao diện.

---

## 9. Thiết kế cơ sở dữ liệu

| Collection | Trường chính | Quan hệ |
| --- | --- | --- |
| `users` | name, email, passwordHash, role, isActive | |
| `refreshtokens` | userId, tokenHash, expiresAt, revokedAt | `userId` → users |
| `movies` | title, genre[], duration, status, posterUrl, youtubeId, isActive | |
| `rooms` | name, rows, seatsPerRow, vipRows[], isActive | |
| `showtimes` | movieId, roomId, startTime, endTime, priceNormal, priceVip, status | → movies, rooms |
| `showtimeseats` | showtimeId, seatNumber, seatType (normal/vip), price, status (AVAILABLE/LOCKED/BOOKED/CANCELLED), lockedBy, lockedUntil, bookingId | → showtimes, bookings |
| `bookings` | userId, showtimeId, status (PENDING/CONFIRMED/CANCELLED), ticketAmount, comboAmount, discountAmount, totalAmount | → users, showtimes |
| `tickets` | bookingId, showtimeId, showtimeSeatId, ticketCode, status (valid/used/cancelled), usedAt, checkInMethod | → bookings, showtimes |
| `combos` | name, price, isActive | |
| `vouchers`, `voucherusages` | code, loại giảm giá, hạn, lượt dùng | → users, bookings |

**Vì sao tham chiếu `_id` thay vì lồng document:** phim, phòng và suất chiếu được nhiều bản ghi khác nhau dùng chung và thay đổi độc lập. Lồng vào đơn hàng sẽ phải sửa lại hàng loạt khi dữ liệu đổi. Riêng đơn hàng lưu sẵn giá lúc đặt để lịch sử không đổi khi giá đổi.

**Chống đặt trùng ghế** dựa trên: index unique `{showtimeId, seatNumber}` (và `{showtimeId, seatId}`) của `showtimeseats`, cập nhật có điều kiện trạng thái ghế trong **transaction**, và job `node-cron` mỗi phút nhả các ghế hết hạn giữ.

**Chống chồng giờ suất chiếu:** kiểm tra `newStart < oldEnd && newEnd > oldStart` trong transaction, kèm index unique có điều kiện `{roomId, startTime}` (chỉ với suất `scheduled`) làm lớp chặn cuối ở database.

**Thống kê** dùng Aggregation Pipeline (`$match`, `$lookup`, `$unwind`, `$facet`, `$group`, `$dateToString` theo múi giờ `Asia/Ho_Chi_Minh`).

---

## 10. Quản lý state và custom hook

- **Context API:** `AuthContext` (người dùng đang đăng nhập) và `ThemeContext` (giao diện sáng/tối) vì là dữ liệu ít đổi và cần ở mọi nơi.
- **Redux Toolkit:** `bookingSlice` giữ danh sách ghế đang chọn (nghiệp vụ chính, nhiều component cùng đọc và sửa). Tổng tiền tính bằng `useMemo`.
- **Custom hook:** `useFetch` (tải dữ liệu, loading, lỗi, refetch, huỷ request khi rời trang), `useDebounce` (trì hoãn 400ms cho ô tìm kiếm), `useCountdown` (đếm ngược giữ ghế, có cleanup), `useSeatMap` (đồng bộ sơ đồ ghế qua Socket.IO), `useAuth`, `useTheme`, `useNotify`.

---

## 11. Bảo mật

- Mật khẩu băm bằng **bcrypt**. Payload JWT chỉ chứa `id`, `role`, `tokenId`, không chứa thông tin nhạy cảm.
- **Access token** có hạn, gửi qua header `Authorization: Bearer`. **Refresh token** nằm trong cookie **HttpOnly**, được xoay vòng mỗi lần làm mới, băm trước khi lưu database.
- Phân quyền bằng middleware ở server; có giới hạn tần suất (rate limit) cho đăng nhập, OTP, giữ ghế.
- Kiểm tra dữ liệu đầu vào bằng Joi; tải ảnh chỉ nhận JPG, PNG, WebP tối đa 2 MB và server tự đặt tên file.
- Secret và chuỗi kết nối chỉ nằm trong `.env`.

---

## 12. Triển khai

1. Tạo database trên **MongoDB Atlas**, cho phép địa chỉ IP của server truy cập, lấy chuỗi kết nối.
2. Triển khai `server/` lên **Render hoặc Railway**: lệnh chạy `npm run start:prod`. Đặt các biến `MONGODB_URI`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CLIENT_ORIGIN` (đúng địa chỉ client), `NODE_ENV=production`, `REFRESH_COOKIE_SAME_SITE=none`.
3. Triển khai `client/` lên **Vercel hoặc Netlify**: đặt `VITE_API_URL` trỏ tới server (có hậu tố `/api`) và `VITE_SOCKET_URL` trỏ tới server.
4. Chạy `npm run seed` và các script nạp phim, suất chiếu **một lần** trên database thật, với biến `SEED_*` đặt tạm rồi gỡ.
5. Lưu ý: ảnh tải lên được lưu trên đĩa của server, nhiều nền tảng sẽ xoá đĩa mỗi lần triển khai lại. Nếu cần giữ ảnh lâu dài hãy dùng dịch vụ lưu trữ ảnh.

**Link triển khai:** _(điền sau khi triển khai)_
**Video demo:** _(điền link)_

---

## 13. Hạn chế và hướng phát triển

- Chưa có thanh toán thật: đặt vé xong là "đã xác nhận" theo đúng đề.
- Ảnh tải lên lưu trên đĩa server; hướng phát triển là chuyển sang Cloudinary hoặc dịch vụ tương tự.
- Bộ kiểm thử phía client còn ít; hướng phát triển là bổ sung test cho luồng chọn ghế và đặt vé.
- Có thể bổ sung gửi email vé, in vé PDF và gợi ý phim theo lịch sử xem.
