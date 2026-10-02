# CLAUDE.md

Hướng dẫn làm việc với codebase ViVuBike (backend thuê xe đạp công cộng — NestJS 12, TypeORM 0.3.31, TypeScript 5.9, Node 22 image, PostgreSQL, Redis, RabbitMQ, Firebase).

## Lệnh thường dùng

```sh
npm run build            # nest build (phải pass trước mọi commit)
npm run lint             # eslint --fix
npm run format           # prettier --write
npm run start:dev        # chạy dev (cần postgres/redis/rabbitmq qua docker compose)
npm run migration:generate -- TenMigration   # sinh migration từ entity
npm run migration:run | migration:revert | migration:show
```

Kiểm thử: **vitest** (`npm test`) — state machine, wallet settlement math, api-envelope. CI: GitHub Actions (lint+build+test+drift check). E2E luồng thuê vẫn verify thủ công bằng mock telemetry (POST /lock/message-data).

## Convention bất biến

### 0.0 Trip lifecycle ownership (Round 4)
- **rent module sở hữu toàn bộ trip lifecycle**: startRent/unlock, temporaryUnlock, scan, endRent, cancel/unlock-pending, manualEnd, telemetry state machine (`applyTelemetryPacket`), warning job — tất cả trong `TripService` + `TripController` của rent module.
- **bicycle module = fleet CRUD thuần** — cấm chứa logic tạo/đổi Rent hay trừ điểm thuê.
- **lock module = hardware**: webhook ingest (đóng băng path), Lock row persistence + emit `sync_status_user_rent`, GPS interval jobs, QR. Cấm ghi Rent/Bicycle/Tracking rows trực tiếp.
- Mọi đổi Rent.status / Bicycle.status PHẢI qua `TripStateService` (`assertTripTransition`/`assertBicycleTransition`) — matrix transition là truth duy nhất; telemetry illegal → warn+skip (không nack-loop).
- Lệnh vendor HTTP (unlock/status/beacon/position-interval) đi qua `LockCommandService` (`@shared/lock-command`) — không gọi HTTP vendor trực tiếp.
- RMQ publisher: KHÔNG truyền `noAck`/`queueOptions` vào client options (reply consumer sẽ bị broker từ chối 406 → crash); publisher eager-connect lúc boot (main.ts).
- TypeORM 0.3 gotcha: `createQueryBuilder()` KHÔNG alias + `addSelect('col')` sẽ silently drop cột `select:false` (vụ login fail round 4) — luôn dùng alias.

### 0.1 Payment (Round 3)
- **WalletService (`src/modules/user/wallet.service.ts`) là đường ghi ví DUY NHẤT** — SQL delta + `FOR UPDATE`. Cấm ghi `points/debtPoints` kiểu read-modify-write.
- Settlement top-up đi qua `settleSuccessfulTopUp`/`markTopUpFailed` (claim PENDING nguyên tử → idempotent, replay không cộng 2 lần). Notification push SAU commit.
- MoMo IPN: HMAC-SHA256 13 field alphabetical, `verifyIpnSignature`. VTCPay callback: SHA-256 positional pipe-join, `verifyCallbackData` (check cả website_id). Ký test bằng secret local để verify — không cần credentials thật.
- Route webhook ĐÓNG BĂNG + `@SkipEnvelope()`: `/payment/callback`, `/payment/momo/callback`, `/lock/message*`.
- `src/common/utils/legacy-repository.ts` là bridge DEPRECATED cho `getRepository()` (300+ chỗ cũ) — code mới inject `@InjectRepository`/`@InjectDataSource`. Xóa dần.

### 0.2 Security
- Password: **bcrypt cost 12** (user + admin + seed). Không hỗ trợ hash HMAC cũ.
- OTP: `crypto.randomInt`; wrongCount enforce ở cả verify; session xóa sau dùng.
- Rate limit: throttler v6 — **ttl tính bằng MILLISECONDS**; global 100/phút qua `HttpThrottlerGuard` (chỉ HTTP — RMQ/WS passthrough); 5/phút cho login/OTP.
- `LOCK_WEBHOOK_SECRET`: nếu set, `/lock/message*` cần header `x-api-key` khớp.

### 0. Auth hai lớp (Round 2)
- Customer = bảng `user`, staff = bảng `admin` — KHÔNG trộn. Phone/username unique theo từng bảng, hai namespace độc lập.
- Decorator: `@UserAuth()` cho route customer, `@AdminAuth(...keys)` cho back-office (keys check ALL — không phải key đầu tiên). `@GetAuthUser()` trả User, `@GetAdmin()` trả Admin.
- Token qua `TokenService` (`@common/auth/token-service`): payload `{ id, type: 'user'|'admin' }`, secret riêng từng loại (`JWT_KEY` vs `JWT_KEY_ADMIN`). Không bao giờ sign token thiếu `type`.
- Cấm tái sinh route `/admin/*` mới bằng cách copy endpoint customer — endpoint back-office mới phải nằm trong `*-admin.controller.ts` hoặc `modules/admin/`.

### 1. Response envelope
- Mọi endpoint HTTP trả `{ data, meta }` qua `TransformInterceptor` (global, đăng ký trong `app.module.ts`).
- Service trả giá trị thô (entity, object) hoặc `List<T>` từ `@utils/list-response` — interceptor tự nhận diện `List` (structural check trong `@utils/api-envelope`) và tách thành `{ data, meta }`. **Không tự bọc envelope trong service/controller.**
- Lỗi trả `{ data: null, meta: null, error: {...} }` qua `HttpExceptionFilter` + `EnvelopeI18nValidationExceptionFilter`.
- Chỉ dùng `@SkipEnvelope()` cho endpoint mà bên thứ 3 parse body (webhook cổng thanh toán).

### 2. Phân trang
- List DTO extends `PageOptionsDto` (`@utils/dto/page-options.dto`); subclass redeclare `page`/`pageSize` với `@Type(() => Number)` vì query param là string.
- Trong service: `const { page, limit, skip } = pageParams(query);` + `return toList([rows, total], page, limit);` — không viết lại phép tính tay.

### 3. DTO validation
- **Mọi property của request DTO phải có class-validator decorator** — ValidationPipe chạy `whitelist: true, forbidNonWhitelisted: true`, property không decorator sẽ bị strip/400.
- Update DTO extends `PartialType(CreateXDto)`, đừng viết tay bản song song.

### 4. Serialization
- Cột nhạy cảm trên entity phải có `@Exclude()` (class-transformer): `password`, `refreshToken`, OTP code… Service không bao giờ trả instance còn giữ password (xem `delete saved.password` trong user.service).

### 5. Database & seed
- Schema thay đổi **chỉ qua migration** (`src/migrations/`). Không bao giờ bật `DB_SYNCHRONIZE` ngoài bootstrap lần đầu trên DB rỗng.
- Không sửa file migration đã chạy — thêm migration mới.
- `ormconfig.ts` (root) cho TypeORM CLI; connection runtime ở `database.module.ts` — sửa connection phải sửa cả hai.
- Dữ liệu gốc = seed files ở `src/database/seeds/*.seed.ts` (idempotent, chạy qua `npm run seed`). **Cấm seeding khi boot** — AppModule không có onModuleInit seed.
- Aliases: `@common/*`, `@shared/*`, `@modules/*` — không dùng relative path vượt ranh giới module.

### 6. Lưu trữ file
- Mọi upload đi qua `FileService` (driver `local|supabase` theo `UPLOAD_DRIVER`) — **cấm ghi disk trực tiếp bằng `fs`** trong module khác. Lock QR là ví dụ đi qua `fileService.uploadBuffer`. Supabase Storage dùng service_role key (server-only); bucket public tự tạo khi upload đầu tiên.
- File được catalog trong entity `File`; các module tham chiếu qua FK relation, không lưu chuỗi URL rời rạc.

### 7. Route & tích hợp ngoài
- **Cấm đổi đường dẫn route** đã tồn tại: webhook VTCPay/MoMo/lock-vendor đã đăng ký URL trong dashboard bên thứ 3. Không `setGlobalPrefix` nếu chưa phối hợp đăng ký lại.
- Webhook endpoints trả raw body cho vendor (không envelope).

### 8. Git
- Commit message theo conventional commits (`feat:`, `fix:`, `chore:`, `refactor:`…).
- Remote duy nhất: `origin = git@github.com:dinhtien150598/vivubike.git` (private). Đây là project độc lập — không liên kết, không tham chiếu bất kỳ repo cũ nào.
- Nhánh `history-backup` (18 commits đầu) **chỉ nằm local, KHÔNG push** — chứa credentials trong README cũ. Nhánh `main` đã được squash thành 1 commit sạch trước khi push (2026-10-02).
- Không commit: `.env`, `serviceAccountKey.json`, `keys/`, `file/` (đã gitignore). Credentials không bao giờ nằm trong code/docs.

## Bối cảnh dự án

- Nguồn gốc: dự án "Hue Smart Bike" (Huế) rebrand thành ViVuBike — vẫn còn vết cũ (`storeId: 'Hue Smart Bike'` trong payment, seed project `HBS_HUE`), sẽ dọn trong các round sau.
- Các vấn đề đã biết nhưng CỐ Ý HOÃN cho round sau: refund endpoint (client VTCPay có sẵn chưa wire; MoMo refund chưa có), TypeORM 1.x, quirk "trả nợ trừ tiếp balance" trong debt-partial settlement (giữ nguyên, cần product review), sendToDevice→sendEach migration còn sót chỗ, eslint no-unused-vars warnings (~160 chỗ dead var).
- Đã vá xong (Round 3): webhook signature verification, bcrypt, OTP brute force, SQLi, rate limit, CORS/helmet, lock webhook secret, ownership check order-status, device/info guard.
- Full audit + ưu tiên refactor: xem kế hoạch round trong hội thoại; contract FE: `docs/API_CONTRACT.md`.
