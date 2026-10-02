# ViVuBike Backend

[![CI](https://github.com/dinhtien150598/vivubike/actions/workflows/ci.yml/badge.svg)](https://github.com/dinhtien150598/vivubike/actions/workflows/ci.yml)

Backend API cho hệ thống thuê xe đạp công cộng ViVuBike, xây dựng trên NestJS + PostgreSQL + TypeORM + Redis + RabbitMQ.

Tài liệu cho frontend (định dạng response, hai loại token user/admin, bảng chuyển route `/admin/*`): [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Cấu trúc mã nguồn

```
src/
  common/     # cross-cutting: config, constants, decorators, guards, filters, interceptors, strategies, utils
  shared/     # hạ tầng: firebase (storage), rabbitmq, redis, socket, stringee (SMS)
  modules/    # domain — auth + user (customer), admin (back-office + role/permission/sim/statistic/api), bicycle, station, lock, rent, payment...
  database/   # seed files (npm run seed)
  migrations/ # TypeORM migrations
  i18n/       # bản dịch vi/en
```

Admin và customer là **hai bảng + hai luồng auth riêng biệt**: app customer đăng nhập `/auth/login`, back-office đăng nhập `/admin/auth/login` (secret JWT riêng `JWT_KEY_ADMIN*`).

## Yêu cầu môi trường

- Node.js ≥ 18 (khuyến nghị LTS mới nhất)
- Docker + Docker Compose
- (Tùy chọn) Tài khoản Firebase — cho push notification, đăng ký qua số điện thoại và lưu ảnh

## Cài đặt

```sh
cp .env.sample .env   # điền giá trị thật — KHÔNG commit file .env
npm install
# nếu npm báo xung đột peer dependency: npm install --legacy-peer-deps
```

Biến môi trường security cần lưu ý (chi tiết trong `.env.sample`): `CORS_ORIGIN` (danh sách origin cho phép — không để `*` production), `REDIS_PASSWORD`, `LOCK_WEBHOOK_SECRET` (đồng bộ với vendor khóa trước khi bật), `JWT_KEY_ADMIN*`, `PAYMENT_STORE_ID`.

Toàn bộ biến môi trường được liệt kê kèm chú thích trong `.env.sample`. Các giá trị nhạy cảm (JWT secret, key cổng thanh toán, key Stringee…) **không bao giờ được commit** — chỉ đặt trên server.

## Database & migrations

Schema được quản lý bằng **TypeORM migrations** (`src/migrations/`), không dùng `synchronize`:

```sh
docker compose up -d postgres        # Postgres local (host port 54322)

npm run migration:run                # áp dụng migration chưa chạy
npm run migration:show               # xem trạng thái
npm run migration:revert             # hoàn tác migration gần nhất
npm run migration:generate -- TenMigration   # sinh migration mới từ entity
npm run seed                         # nạp dữ liệu gốc (xem bên dưới)
```

## Kiểm thử

Unit test chạy bằng **vitest** (thay cho jest 27 chưa từng cấu hình chạy được — roadmap 3.7). Test thuần, không cần database:

```sh
npm test            # vitest run (một lần)
npm run test:watch  # vitest (watch mode)
```

Test nằm cạnh source dưới dạng `*.spec.ts` (`src/**/*.spec.ts`):

- `src/modules/rent/trip-state.service.spec.ts` — khóa toàn bộ ma trận chuyển trạng thái trip/bicycle (kể cả regression `PENDING_RETURN → ACTIVE` từ bug telemetry).
- `src/modules/user/wallet.service.spec.ts` — khóa từng giá trị của `computeTopUpSettlement` (gồm quirk debt-partial còn được giữ nguyên).
- `src/common/utils/api-envelope.spec.ts` — contract envelope `{ data, meta }` cho frontend.

CI (`.github/workflows/ci.yml`) chạy 2 job trên mỗi push vào `main` / pull request: `quality` (lint + build + test) và `migrations-check` (áp migration lên Postgres sạch, rồi `migration:generate` — fail nếu entity sinh ra migration mới, tức schema drift).

Xác minh luồng trip end-to-end (rent → unlock → telemetry → end) từng là bộ curl mock-telemetry thủ công (POST `/lock/message-data`) — đã tự động hóa thành bộ e2e dưới đây.

### E2E (HTTP ngoài, cần full stack)

Bộ e2e tự động thay bộ curl thủ công: `test/e2e/*.e2e-spec.ts` chạy bằng vitest nhưng **không dùng Nest testing module** — gọi trực tiếp app đang chạy qua HTTP (`fetch`) và assert DB qua `pg`. Telemetry khóa được mô phỏng bằng `POST /lock/message-data` (webhook không auth khi `LOCK_WEBHOOK_SECRET` trống), trạng thái rent cập nhật bất đồng bộ qua RabbitMQ nên spec poll DB (`waitFor`, timeout 15s).

Yêu cầu trước khi chạy:

```sh
docker compose up -d          # postgres (54322) + redis (6377) + rabbitmq (5673)
npm run build && npm run start:prod &   # app trên :4000 (hoặc dev server đang chạy)
curl localhost:4000/health    # {"status":"ok",...}
```

```sh
npm run test:e2e
```

- Mỗi spec tự tạo fixture của nó (user KYC + ví 500000 điểm, trạm, xe LOCKED + khóa IMEI mới) bằng SQL với **suffix ngẫu nhiên** — các file chạy song song an toàn, không phụ thuộc thứ tự, không dọn row (DB CI dùng để vứt).
- Cấu hình qua env: `E2E_BASE_URL` (mặc định `http://localhost:4000`), `E2E_DATABASE_URL` hoặc `POSTGRES_*` (mặc định `postgres://admin:admin123@localhost:54322/vivubike-dev`), `E2E_ADMIN_PASSWORD` (mặc định `admin123`).
- Không có lock vendor thật (`LOCK_NEW_MODEL_URL` trống) → lệnh mở khóa fail-soft → rent luôn dừng ở `PENDING_RENT` trước khi telemetry xác nhận — đúng kịch bản assertion.
- CI chạy job `e2e` (`.github/workflows/ci.yml`) với postgres/rabbitmq/redis services, app build + migration + seed rồi start `start:prod` trước khi `npm run test:e2e`.

Các luồng được khóa: trip lifecycle đầy đủ (scan → unlock → telemetry ACTIVE/TEMPORARY → end → chuyến 2), debt gate (`/user/debt`, chặn unlock khi âm điểm, nạp xong thuê được), reservation (giữ xe / người khác bị chặn / holder CONVERTED / cancel hoàn điểm), coupon (template 20% → send → unlock trừ 40000 → USED, không redeem lại được), referral (apply mã → chuyến COMPLETED đầu → referrer +50000 + bill REFERRAL_REWARD, đúng 1 lần), vé tháng (mua −300k → ride miễn phí trong cửa sổ 30 ngày, cửa sổ không bị end trip ghi đè).

## Seed dữ liệu gốc

Seed nằm ở `src/database/seeds/` và chạy bằng script `src/database/seed.ts`:

```sh
npm run seed
```

- Seed **idempotent** — chạy lại nhiều lần là no-op (upsert theo natural key hoặc create-if-missing).
- Seed **KHÔNG chạy khi boot app** — app start không đụng vào dữ liệu seed.
- Sau `migration:run` (đặc biệt là database mới) **phải chạy `npm run seed`** để có admin (SUPER_ADMIN), permission/role và các dữ liệu gốc (system config, phương thức thanh toán, country/organization/district/commune, topic thông báo, vé DAY/BLOCK).
- Tài khoản admin chỉ được **tạo khi chưa tồn tại** (`ADMIN_USERNAME`) — seed không bao giờ reset mật khẩu hay gán lại role của admin đã có.
- Thiếu `ADMIN_USERNAME`/`ADMIN_PASSWORD`/`ADMIN_PHONE` trong env thì seed admin fail (exit khác 0).

Lưu ý:

- `DB_SYNCHRONIZE=true` **chỉ dùng đúng một lần** để bootstrap database local rỗng (tạo schema từ entity). Sau đó luôn để `false` và dùng migration.
- Không bao giờ sửa file migration đã chạy — luôn thêm migration mới.
- Trên production, `npm run build` trước khi chạy migration (CLI đọc từ `dist/migrations`).

## Chạy local

```sh
docker compose up -d postgres redis rabbitmq
npm run start:dev
```

- API lắng nghe tại `PORT` trong `.env` (mặc định 4000). Route không có prefix (`/auth`, `/station`…).
- Swagger UI (chỉ khi `APP_ENV != production`): `http://localhost:4000/api`
- Thiếu `serviceAccountKey.json` app vẫn boot bình thường — chỉ các tính năng Firebase bị tắt và in warning.

## Lưu trữ ảnh (Supabase Storage)

Ảnh upload và QR code khóa xe lưu trên **Supabase Storage** (bucket public, tự tạo khi upload đầu tiên — không cần setup tay):

1. Tạo project tại [supabase.com](https://supabase.com) (free tier đủ dùng).
2. Vào **Project Settings → API**, copy 2 giá trị:
   - `Project URL` → `SUPABASE_URL` trong `.env`
   - `service_role` key (mục `Project API keys`) → `SUPABASE_SERVICE_ROLE_KEY` — **key bí mật, chỉ đặt trên server, không commit**
3. Trong `.env`: `UPLOAD_DRIVER=supabase`, `SUPABASE_STORAGE_BUCKET=vivubike` (tên bucket, tùy ý).
4. `serviceAccountKey.json` (Firebase) **vẫn cần** cho push notification + đăng ký qua SĐT — nhưng không còn liên quan đến lưu ảnh.

`UPLOAD_DRIVER=local` là chế độ cũ (ghi vào thư mục `./file`) — chỉ dùng để chuyển tiếp.

## Deploy (Docker)

```sh
docker compose up -d --build
```

Container tự chạy `migration:run` + `npm run seed` (idempotent, an toàn khi chạy lại mỗi lần start) trước khi start app. Nếu Postgres chưa sẵn sàng, container sẽ restart vài lần (do `restart: always`) rồi ổn định — xem log bằng `docker logs vivubikebackend`.
