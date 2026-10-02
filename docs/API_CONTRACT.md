# API Contract — ViVuBike Backend

Tài liệu này là **cam kết định dạng response** giữa backend và frontend. Mọi endpoint HTTP tuân theo các quy tắc dưới đây (trừ danh sách webhook ghi rõ ở cuối).

## 1. Envelope thành công — `{ data, meta }`

Mọi response thành công có đúng 2 field:

```jsonc
// Endpoint đơn
{ "data": { "id": 1, "name": "..." }, "meta": null }

// Endpoint phân trang
{
  "data": [ /* ... */ ],
  "meta": {
    "page": 1,        // trang hiện tại (bắt đầu từ 1)
    "pageSize": 10,   // số bản ghi mỗi trang
    "total": 42,      // tổng số bản ghi khớp filter
    "totalPage": 5    // tổng số trang
  }
}
```

## 2. Envelope lỗi — `{ data, meta, error }`

Mọi lỗi (validation, business, 401/403/404/500…) có dạng:

```jsonc
{
  "data": null,
  "meta": null,
  "error": {
    "statusCode": 400,
    "message": "Thông báo lỗi chính (string)",
    "errors": ["chi tiết lỗi 1", "chi tiết lỗi 2"]   // tùy loại lỗi
  }
}
```

FE chỉ cần kiểm tra `body.error` để biết request thất bại.

**Lỗi validation** (body/query không hợp lệ) có `statusCode: 400`, `message: "Validation failed"` và `errors` là mảng thông báo đã dịch theo ngôn ngữ (truyền `?lang=vi|en`).

## 3. Thay đổi hành vi quan trọng

| Thay đổi | Chi tiết |
|---|---|
| **Envelope bắt buộc** | Mọi endpoint trả `{ data, meta }` — FE đọc `body.data`. |
| **Field lạ trong body/query → 400** | `whitelist + forbidNonWhitelisted`: property không có trong DTO bị từ chối. |
| **Field nhạy cảm bị ẩn vĩnh viễn** | `password`, `refreshToken`, mã OTP không bao giờ xuất hiện trong response. |
| **Phân trang thống nhất** | Query: `page` (từ 1), `pageSize` (mặc định 10). |
| **Đường dẫn customer KHÔNG đổi** | `/auth/*`, `/user/profile`, `/bicycle/unlock`, `/rent/end`… giữ nguyên. |

## 4. Xác thực — hai loại token (Round 2)

| | Customer (app) | Admin (back-office) |
|---|---|---|
| Login | `POST /auth/login` (SĐT/username + password) | `POST /admin/auth/login` (username + password) |
| Refresh | `POST /auth/refreshToken` | `POST /admin/auth/refresh` |
| JWT claim | `type: "user"` | `type: "admin"` |
| Secret | `JWT_KEY` | `JWT_KEY_ADMIN` (riêng — token loại này không dùng được cho loại kia, sẽ 401) |

Login/register/refresh trả `{ data: { token, expiredTime, refreshToken } }` — `expiredTime` là **epoch milliseconds**.

Bảng `user` chỉ chứa khách hàng; staff nằm ở bảng `admin` riêng. Phone/username unique **theo từng bảng** — SĐT admin trùng customer không gây xung đột, hai hệ thống đăng nhập độc lập.

`GET /user/:id`, `GET /user/phone/:phone` giờ chỉ tra được customer.

## 5. Round 2 — Route back-office chuyển sang `/admin/*`

| Cũ | Mới |
|---|---|
| `POST /user` · `GET /user` | `POST /admin/users` · `GET /admin/users` |
| `GET /user/admin` · `POST /user/create-admin` | `GET /admin/admins` · `POST /admin/admins` |
| `GET /user/admin/:userId` | `GET /admin/users/:id` |
| `PUT /user/:id` | `PUT /admin/users/:id` |
| `POST /user/admin/:userId/deposit-point` | `POST /admin/users/:id/deposit-point` |
| `POST /user/admin/:userId/toggle-status` | `POST /admin/users/:id/toggle-status` |
| `POST /bicycle` · `PUT/DELETE /bicycle/:id` | `POST /admin/bicycles` · `PUT/DELETE /admin/bicycles/:id` |
| `GET /bicycle/:id/get-log-history` | `GET /admin/bicycles/:id/get-log-history` |
| `POST /bill/evict-user-point` | `POST /admin/bills/evict-user-point` |
| `GET /bill` · `GET /bill/:id` | `GET /admin/bills` · `GET /admin/bills/:id` |
| `GET /bill/:userId/list` · `GET /bill/user/:id` | `GET /admin/bills/by-user/:userId` · `GET /admin/bills/users/:id` |
| `/coupon*` (template CRUD + send) | `/admin/coupons*` |
| `POST /faq` · `PUT/DELETE /faq/:id` | `POST /admin/faqs` · `PUT/DELETE /admin/faqs/:id` |
| `GET /file` · `GET/DELETE /file/:id` | `GET /admin/files` · `GET/DELETE /admin/files/:id` |
| `POST /guide` · `PUT/DELETE /guide/:id` | `POST /admin/guides` · `PUT/DELETE /admin/guides/:id` |
| `/kyc*` (duyệt/list) | `/admin/kyc*` (list theo user: `GET /admin/kyc/user/:userId`) |
| `/lock` CRUD + position/manual-unlock/list-package | `/admin/locks*` |
| `POST /news` · `PUT/DELETE /news/:id` | `POST /admin/news` · `PUT/DELETE /admin/news/:id` |
| `/notification/send|sendTest|test-socket` | `/admin/notifications/send|send-test|test-socket` |
| `/notification/template*` · `/notification/topic*` | `/admin/notifications/templates*` · `/admin/notifications/topics*` |
| `/payment/method*` · `/payment/admin/*` | `/admin/payment-methods*` · `/admin/payments/*` |
| `/rating*` (admin) | `/admin/ratings*` |
| `/rent` admin CRUD/manual-end/refund | `/admin/rents*` |
| `/report/incident*` (admin) | `/admin/reports/incident*` |
| `POST /station` · `GET /station/admin(/:id)` · `PUT/DELETE /station/:id` | `POST /admin/stations` · `GET /admin/stations(/:id)` · `PUT/DELETE /admin/stations/:id` |
| `GET/PUT /ticket/:id` | `GET/PUT /admin/tickets/:id` |
| `/role*` · `/permission*` · `/statistic/*` · `/sim*` | `/admin/roles*` · `/admin/permissions*` · `/admin/statistics/*` · `/admin/sims*` |
| `GET /api/list` | `GET /admin/apis/list` (**mới yêu cầu quyền** `VIEW_PERMISSION` — trước đây public) |

Lưu ý: `POST /notification/sendTest` và `test-socket` trước đây không cần đăng nhập — giờ cần admin.

## 6. Endpoint giữ định dạng riêng (webhook — FE không gọi các route này)

- `POST /payment/callback`, `GET /payment/callback` (VTCPay)
- `POST /payment/momo/callback`, `GET /payment/momo/callback` (MoMo redirect)
- `POST /lock/message`, `POST /lock/message-data` (lock vendor server)
- `GET /payment/:orderId/status` — tra trạng thái đơn, không guard (giữ nguyên hành vi cũ)
- `GET /file/:imgPath` — **deprecated**, trả file nhị phân; chỉ còn cho URL cũ. Ảnh mới có URL tuyệt đối `https://storage.googleapis.com/...`.

## 7. Swagger

Khi `APP_ENV != production`, Swagger UI tại `/api` — các endpoint cốt lõi đã khai báo schema envelope (`EnvelopeOf*`, `PaginatedEnvelopeOf*`).

## 8. Payment (Round 3)

- Mã đơn mới có prefix **`VVB-`** (cũ `HSB-`).
- Nạp điểm tối thiểu **10.000** (`amount < 10000` → 400).
- Webhook đã **verify signature**: MoMo IPN (HMAC-SHA256 13 field), VTCPay callback (SHA-256 positional). Body sai ký → 400.
- **Idempotent**: callback/IPN trùng lặp không cộng điểm lần 2.
- Mapping mã lỗi MoMo: `0` thành công · `1006` hủy · `13`/`11` thất bại · `1000`/`1005` chờ (giữ PENDING).
- `GET /payment/:orderId/status` giờ **yêu cầu token** và chỉ tra được đơn của chính mình.
- Quan trọng: MoMo IPN thật gửi kèm `accessKey` — đã đưa vào whitelist DTO (trước đây mọi IPN thật bị 400).

## 9. Thuê xe (Round 4)

- **KYC bắt buộc**: user chưa duyệt CCCD gọi unlock → 400 "Bạn cần hoàn tất định danh (KYC) trước khi thuê xe."
- **Unlock response giờ trả `status` THẬT**: khi vendor khóa không phản hồi, `status: "PENDING_RENT"` (trước đây luôn hardcode "ACTIVE"). FE dựa vào `stateRent`/`stateBicycle` như cũ — 2 field này luôn đúng.
- Cancel pending rent giờ **trả xe về trạng thái khóa** (trước đây xe kẹt PENDING_RENT) + hoàn điểm.
- Chuyến đã COMPLETED không thể bị telemetry kích hoạt lại.

## 10. Reservation — giữ xe (Phase 2.3)

User có thể giữ 1 xe đang LOCKED tại trạm trong **10 phút** (`RESERVATION_TTL_MINUTES`) trước khi đến mở khóa.

| Route | Ý nghĩa |
|---|---|
| `POST /bicycle/reserve` | Giữ xe. Body: `{ bicycleId }`. Trả `{ data: { id, bicycleId, status: "ACTIVE", expiresAt, createdAt } }`. |
| `POST /bicycle/reserve/:reservationId/cancel` | Tự nhả xe trước khi hết hạn. Trả reservation vừa cập nhật. |
| `POST /bicycle/unlock` | Không đổi — chính chủ mở khóa xe đang giữ bình thường. |

Hành vi:

- **Tự nhả sau 10'**: hết hạn xe tự trả về trạng thái LOCKED qua job BullMQ `reservation-expire` và user nhận FCM thông báo. Không có phí.
- **1 user 1 hold**: gọi `reserve` khi đang giữ xe khác → hold cũ tự hủy (xe cũ nhả về LOCKED), hold mới thay thế.
- **Xe đang giữ là "độc quyền"**: user khác unlock xe đó → 400 `reservation.notYours` ("Xe đang được giữ bởi người dùng khác"). Chỉ chính chủ unlock được; hold chuyển CONVERTED rồi đi tiếp luồng thuê như thường.
- `reserve` chỉ nhận xe `LOCKED`, đang active, có khóa (400 `reservation.notReservable` nếu xe không ở trạng thái giữ được; heartbeat/pin/trạm vẫn do unlock kiểm tra).
- Race 2 user giữ cùng 1 xe: ai thắng claim `LOCKED → RESERVED` người đó giữ, người kia nhận 400 `bicycle.rentingByOtherUser`.

## 11. WebSocket (realtime) — trạng thái chuyến đi (Roadmap 3.4)

Kênh socket.io thay việc FE polling trạng thái chuyến. Gateway chạy **trên cùng host/port với app HTTP** (không có port riêng), default namespace `/`.

**Kết nối + auth** — JWT user truyền qua `auth` object (KHÔNG đưa token lên query string — URL bị log ở proxy):

```js
const socket = io('https://<api-host>:<PORT>', { auth: { token: '<JWT user>' } });
```

- Token hợp lệ (`type: "user"`, ký bởi `JWT_KEY`) → server **tự join** room `user:{id}` — FE không cần gọi event join nào thêm.
- Token thiếu → kết nối vẫn thông (tương thích admin badge cũ) nhưng **không bao giờ nhận event `trip:*`**.
- Token sai/hết hạn/sai loại (admin token) → server **disconnect** ngay.

**Events (server → room của chính user đó):**

`trip:state` — chuyến đi đang chạy đổi trạng thái do bản tin telemetry (mở/đóng khóa):

```jsonc
{
  "rentId": 123,
  "status": "ACTIVE",               // ACTIVE | TEMPORARY
  "stateRent": "Xe đang di chuyển", // text tiếng Việt (enum StateRent, giống HTTP response)
  "bicycleStatus": "RENTAL"         // RENTAL (đang chạy) | TEMPORARY (khóa tạm)
}
```

`trip:ended` — chuyến đi kết thúc: endRent thường, admin kết thúc hộ, hệ thống tự kết thúc quá giờ, hoặc huỷ chuyến pending:

```jsonc
{
  "rentId": 123,
  "status": "COMPLETED", // COMPLETED | CANCELLED
  "totalPoints": 25000   // tổng điểm chuyến đi (ticket + quá giờ); CANCELLED luôn = 0 (hoàn điểm báo qua FCM/bill, không qua event này)
}
```

Ghi chú:

- Event là **best-effort**: lỗi socket không bao giờ ảnh hưởng luồng thuê/trả xe. Khi socket reconnect, FE nên re-fetch trạng thái qua HTTP — **các endpoint polling giữ nguyên, vẫn hỗ trợ**.
- Event cũ của admin badge (`count-noti-request`, `noti-request`, `increase-noti-count`, `user-debt-point`, `updated-noti-request`) **không đổi** — hiện chưa có auth (hạn chế đã biết, xử lý round sau).
- CORS của gateway theo `CORS_ORIGIN` (danh sách origin như HTTP), không còn `*`.
- Hạn chế đã biết: chưa có Socket.io Redis adapter — khi chạy nhiều instance (PROCESS_ROLE split), event chỉ tới client đang nối đúng instance phát event; adapter là bước kế tiếp của 3.4.

## 9. Tính năng Phase 2 (coupon · referral · reservation · vé tháng · hoàn tiền admin · debt)

| Endpoint | Mô tả | Auth |
|---|---|---|
| `POST /bicycle/unlock` (thêm field) | `couponCode?: string` — mã giảm giá % trên vé BLOCK; response thêm `discount` + `couponCode` | User |
| `POST /bicycle/reserve` · `POST /bicycle/reserve/:id/cancel` | Giữ xe 10 phút (tự nhả qua hệ thống); 1 user 1 hold; xe giữ chặn unlock từ user khác | User |
| `POST /referral/apply {code}` | Áp mã giới thiệu (1 lần, trước chuyến COMPLETED đầu, không tự-giới-thiệu) | User |
| `GET /user/debt` | `{debt, canRent}` — số điểm nợ hiện tại cho banner FE | User |
| `GET /bill/:id/receipt` | **PDF biên lai** chuyến đi (chỉ chủ hóa đơn) | User |
| `GET /admin/bills/:id/receipt` | PDF biên lai (admin, không kiểm ownership) | Admin `VIEW_BILL` |
| `POST /admin/payments/:paymentId/refund {reason?}` | Hoàn tiền qua cổng gốc (MoMo v2 / VTCPay), quyền `REFUND_PAYMENT` mới — **chạy `npm run seed` lại trên DB có sẵn để có permission** | Admin |

**Vé tháng** — `POST /ticket/buy {ticketType: "MONTH", quantity: 1}`:
- Trừ 300.000 điểm (seed), hiệu lực **30 ngày**.
- Unlock với `ticketType: "MONTH"`: miễn phí lượt đi, **quá 50 phút vẫn tính overtime**; cửa sổ 30 ngày không bị end chuyến ảnh hưởng.

**Rule nợ (chốt product)**: mọi lần nạp **tất toán hết nợ trước** — credit trừ nợ trước, phần thiếu lấy từ balance (có thể âm), phần thừa là điểm đi tiếp. Unlock bị chặn khi `points < 0` kèm đúng số tiền cần nạp; FE đọc `GET /user/debt` cho banner.

## 10. WebSocket (realtime)

- Kết nối socket.io cùng port app, auth: `{ token: "<JWT user>" }` trong handshake.auth.
- Token hợp lệ → tự join room `user:{id}`; token sai/hết hạn → bị ngắt kết nối.
- Events nhận: `trip:state` `{rentId, status, stateRent, bicycleStatus}` (đang đi / tạm khóa) · `trip:ended` `{rentId, status: "COMPLETED", totalPoints}` (kết thúc / hủy / admin force-end).
- Polling HTTP vẫn hỗ trợ song song.
- Đã biết: emit từ process worker cần Redis adapter để tới client đang nối vào process api (deferred — single-process hiện tại không ảnh hưởng).

## 12. Vé đa chuyến (ticket-flow redesign 2026-10-02)

Cả 3 loại vé đều là **pass dùng KHÔNG GIỚI HẠN số chuyến** trong cửa sổ hiệu lực: quét mã → mở 1 xe → đi → trả tại trạm → khóa → mở tiếp xe KHÁC cùng pass, không trừ thêm điểm per-ride. `UNIQUE` cũ trên `rent.ticketId` đã drop — nhiều chuyến cùng treo vào một pass.

| Vé | Cửa sổ hiệu lực | Kích hoạt | Trả tiền lúc |
|---|---|---|---|
| **DAY** | Đến **cuối ngày hôm nay** (23:59:59 giờ VN) | Ngay khi mua (`status USED`) | Lúc mua (bill `BUY_TICKET_DAY` âm) |
| **BLOCK** (theo ca) | **4 giờ kể từ unlock đầu tiên** | Tại **unlock đầu tiên** | Lúc kích hoạt (bill `BUY_TICKET_BLOCK` lúc unlock, đã gồm coupon nếu có) |
| **MONTH** | 30 ngày kể từ lúc mua | Ngay khi mua | Lúc mua (bill `BUY_TICKET_MONTH` âm) |

- `POST /ticket/buy {ticketType: "BLOCK"}`: chỉ "đặt" vé chưa kích hoạt (`status USED`, `startTime`/`endTime` null) — **không trừ điểm, không tạo bill**. Mua DAY/MONTH trừ điểm ngay như cũ.
- Unlock: `ticketType` DAY/MONTH yêu cầu pass đang hiệu lực của đúng loại — không có → 400 kèm hướng dẫn mua. BLOCK không có pass hiệu lực → tự **kích hoạt** (dùng vé đã đặt trước hoặc tạo mới) và trừ điểm tại đó; các unlock tiếp theo trong cửa sổ → dùng lại pass, miễn phí.
- Kết thúc chuyến (end/manual-end/sweep) **không đụng vào cửa sổ pass** — `endTime` của `ticket_user` là cửa sổ hiệu lực, thời gian từng chuyến nằm trên `rent.startTime`/`returnTime`.
- **Bill `PAY_RENT` của chuyến dùng pass: `ticket_price = 0`** (tiền vé nằm trên bill mua/kích hoạt); chỉ cộng overtime nếu có. Chuyến kích hoạt vé BLOCK mang `ticket_price` = giá đã trả.
- **OT per-ride giữ nguyên** cho cả 3 loại: chuyến quá 50 phút (`minutesForOriginalPrice`) tính `ceil(phút quá / 5) × overTimePrice`. MONTH vẫn miễn phí phần trong hạn.
- **Huỷ chuyến PENDING_RENT**: DAY/MONTH — không hoàn, pass giữ nguyên. BLOCK — chỉ hoàn `paidPrice` + huỷ pass khi chuyến này là người dùng duy nhất của pass (là lần kích hoạt vừa trừ tiền); chuyến chia sẻ pass → hoàn 0, pass nguyên vẹn.
- **Cảnh báo deadline (FCM)**: 2 job BullMQ — trước deadline **15 phút** ("Còn 15 phút nữa là hết thời gian vé / trạm đóng cửa…") và **5 phút** ("Còn 5 phút — hãy trả xe ngay tại trạm gần nhất."). Deadline = **min(giờ đóng cửa trạm hôm nay, endTime của pass)**; fallback = `startTime + minutesForOriginalPrice` khi không tính được. Chuyến kết thúc/huỷ sẽ gỡ cả 2 job.
- **Phạt quá ngày**: rent ACTIVE/TEMPORARY đã qua deadline mà chưa trả → sweeper hằng ngày trừ **+15.000 điểm** (env `OVERDAY_PENALTY_POINTS`) — bill `OVERDAY_PENALTY` điểm âm, ví có thể âm (chặn unlock qua debt gate), FCM "Quá ngày chưa trả xe". Exactly-once theo (rent, ngày). **Không tự kết thúc chuyến.**
- **Gate giờ thuê mới**: unlock chỉ nhận trong khung **0:00 → 22:00** giờ VN (`RENTAL_END_HOUR`, mặc định 22; `RENTAL_TIME_GATE=off` để tắt cho e2e/CI). Ngoài khung → 400 `rent.outsideHours`. Chuyến ĐANG ĐI qua 22h **không bị ép kết thúc**, OT vẫn tính per-ride.
- **Cảnh báo OT sắp không đủ điểm (FCM, dự tính)**: khi telemetry ghi nhận chuyến đang ở OT mà điểm user không đủ chi trả dự tính (`ceil(phút quá/5) × overTimePrice`) → FCM nhắc trả xe/nạp điểm. Tối đa **1 lần/rent/24h** (Redis throttle). Đây là cảnh báo dự tính, **không phải hóa đơn** — bill chỉ ghi ở endRent.
