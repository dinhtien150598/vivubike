# ViVuBike — Roadmap phát triển (từ v1.0.0)

> Trạng thái khởi điểm (sau Round 1-4): migrations + envelope `{data,meta}` chuẩn, tách user/admin, KYC bắt buộc khi thuê, trip lifecycle thuộc rent module (TripService + TripStateService), ví atomic qua WalletService, MoMo/VTCPay verify signature, Supabase Storage, bcrypt/OTP/rate-limit/helmet, 0 test.
>
> Ước lượng: **S** = ≤1 ngày · **M** = 1-3 ngày · **L** = >3 ngày. Mỗi phase triển khai thành 1-4 commits riêng, build + verify trước khi chuyển phase. KHÔNG push nếu không có yêu cầu.

---

## Phase 1 — Bảo vệ tiền & tự vệ vận hành 🛡️ ✅ HOÀN TẤT (2026-10-02)

**Mục tiêu:** loại bỏ mọi trạng thái kẹt cần admin thủ công. Hiện tại: unlock fail → tiền kẹt vô hạn; user bỏ máy giữa chuyến → overtime tích vô hạn → admin manual-end từng ca.

| # | Task | Size | Ghi chú |
|---|---|---|---|
| 1.1 ✅ | Setup **BullMQ** trên Redis sẵn có (queue chuẩn hóa + worker pattern + retry/backoff) | M | Điều kiện cần để bỏ in-memory scheduler |
| 1.2 ✅ | **Auto-cancel PENDING_RENT** quá `minute_cancel_pending_rent` → hoàn điểm + trả xe LOCKED | S | Vá "tiền kẹt vô hạn" khi unlock fail |
| 1.3 ✅ | **Sweeper lock-chết**: rent PENDING_RENT mà lock offline >15' → hủy + hoàn | S | Đặp bộ 3 tự vệ với 1.2 |
| 1.4 ✅ | **Auto-end overtime**: quá giờ warn thêm X' → tự kết thúc chuyến + tính phí | M | Hiện chỉ warn FCM, không end |
| 1.5 ✅ | **Idempotency-Key** cho unlock/end (header + bảng idempotency) | S | Chống double-tap/retry FE |
| 1.6 ✅ | Chuyển JobRegister in-memory (warning-end-rent, GPS interval jobs) → BullMQ delayed/repeatable jobs | M | Bỏ ràng buộc single-instance, job sống qua restart |

**Kết quả:** 0 ca kẹt cần admin; nền tảng scale ngang đã mở khóa.

**Bổ sung sau close (2026-10-02):** E2E suite 27 tests/6 spec (test/e2e — HTTP + DB asserts, mock telemetry) tự động hóa toàn bộ quy trình verify thủ công; CI thêm job `e2e` chạy full stack trên service containers. Fix 2 bug CI: drift-check exit code + thiếu exclude build config. Tổng cộng **39 unit + 27 e2e = 66 automated tests**, CI xanh toàn diện.
**Verify ĐÃ PASS:** idempotency replay (header + không double-charge) · auto-cancel overdue (refund 50k + bike LOCKED) · auto-end overtime 130' (OT phí 16k + trace tự động) · sweeper lock-chết cùng pipeline. Mọi luồng test bằng mock telemetry trên DB thật.

---

## Phase 2 — Chuyển đổi & doanh thu 💰 ✅ HOÀN TẤT (2026-10-02)

**Mục tiêu:** lấp feature gap so với app chuẩn, tăng chuyển đổi và giữ chân.

| # | Task | Size | Ghi chú |
|---|---|---|---|
| 2.1 ✅ | **Coupon**: wire vào unlock/buy-ticket HOẶC xóa module (quyết định product) | M | Hiện module dead — rủi ro nhầm lẫn |
| 2.2 ✅ (push) | **Push điểm thấp khi unlock bị chặn** (FCM LOW_BALANCE) — auto top-up thật cần gateway tokenization, defer | S→done | Giảm drop-off khi thuê |
| 2.3 ✅ | **Reservation — giữ xe 10 phút** (hold + release tự động qua BullMQ) | M ✅ done | Feature tiêu chuẩn của mọi app bike-share |
| 2.4 ✅ | **Referral** — apply mã + thưởng +50k trên chuyến COMPLETED đầu tiên của người được giới thiệu | M ✅ done | Tăng trưởng |
| 2.5 ✅ | **Refund endpoints**: `POST /admin/payments/:id/refund` — MoMo v2 refund (signature đầy đủ) + VTCPay client | M ✅ done | Admin tự xử hoàn tiền qua cổng |
| 2.6 ✅ | **Vé tháng** (TicketType.MONTH, 30 ngày, unlock miễn phí trong hạn, overtime vẫn tính, seed 300k) | M ✅ done | Doanh thu định kỳ |
| 2.7 ✅ | **PDF receipt** `GET /bill/:id/receipt` (owner) + `GET /admin/bills/:id/receipt` | S ✅ done | Niềm tin + kế toán |

**Phụ thuộc:** 2.3 dùng BullMQ từ Phase 1. **FE phối hợp:** luồng reservation + redeem coupon (đã có: couponCode trong unlock, response discount/couponCode).

**Bonus ngoài kế hoạch (phát hiện khi test):** vá money-leak — cancel DAY hoàn điểm dù pass được trả lại (loop +50k vô hạn); BLOCK refund theo paidPrice coupon-aware (migration ticket_user.paidPrice).

---

## Phase 3 — Quan sát & nền tảng scale 📈 ✅ HOÀN TẤT (2026-10-02)

| # | Task | Size | Ghi chú |
|---|---|---|---|
| 3.1 ✅ | Logger pino (request-id) + Prometheus metrics `/metrics` + healthchecks `/health` | M ✅ done | Không quan sát được = không scale được |
| 3.2 ✅ | **Tách telemetry consumer thành worker process riêng** (HTTP API ≠ RMQ consumer) | M ✅ done — `PROCESS_ROLE` all/api/worker (boot-verified) | Bước đầu tách hybrid process. Code xong: env `PROCESS_ROLE` (`all`\|`api`\|`worker` — role 'api' không nối RMQ consumer và không chạy BullMQ workers; role 'worker' listen PORT+1 chỉ cho /health + /metrics), service `vivubike-worker` trong docker-compose |
| 3.3 ✅ | PgBouncer sidecar + pool size qua `DB_POOL_SIZE` (fix: TypeORM pg dùng `extra.max`) | S ✅ done | |
| 3.4 ✅ | **WebSocket trip state** (Socket.io, JWT fail-closed, room per-user, emit post-commit) | L ✅ done — Redis adapter multi-instance defer đến khi tách api/worker emit | Dữ liệu Tracking đã có. Code xong: gateway xác thực JWT user qua `auth.token` (fail-closed — token sai/hết hạn bị disconnect; thiếu token vẫn vào được cho admin badge cũ), tự join room `user:{id}`, emit `trip:state`/`trip:ended` từ telemetry + endRent + manualEnd + sweeper (best-effort, try/catch, emit sau COMMIT); CORS gateway theo `CORS_ORIGIN`. Hợp đồng FE tại docs/API_CONTRACT.md §11. **Còn lại: Socket.io Redis adapter cho multi-instance + wiring FE** |
| 3.5 ✅ | Batch telemetry writes (2s/IMEI) + throttle emit 30s + retention 90 ngày + 2 index | M ✅ done — partition bảng defer → 4.3 | Giảm write amplification. Code xong: write-behind 2s cho UPDATE lock (last-write-wins/IMEI) + throttle emit `sync_status_user_rent` 30s/IMEI (LOCK/UNLOCK luôn emit); cron retention tracking 90 ngày (`TRACKING_RETENTION_DAYS`) batch 5000; index `idx_tracking_createdAt` + `idx_rent_status_startTime`. **Partition bảng tracking/log DEFER → 4.3** |
| 3.6 ✅ (groundwork) | Read replica cho statistic/report | M ✅ — config env-driven; chuyển read sang replica là bước sau | Code xong nền tảng config: `DATABASE_REPLICA_URLS` → TypeORM replication (master = `POSTGRES_*`, slaves round-robin — mặc định TypeORM; `extra.max` áp cho pool master lẫn slave); block `postgres-replica` (comment) trong docker-compose + doc `.env.sample` — streaming replication là việc DBA. ormconfig.ts (migration CLI) giữ luôn trỏ master vì DDL trên replica phá streaming. **Chuyển read statistic/report sang replica DEFER (cần DataSource thứ 2)** |
| 3.7 ✅ | **CI pipeline (3 jobs) + vitest 39 unit + 27 e2e** — tự động hóa toàn bộ suite verify thủ công | L ✅ done | Nền tảng 0 test từ trước |
| 3.8 ✅ | Review product — **ĐÃ CHỐT (2026-10-02)**: ① Rule nợ xác nhận bởi chủ project: "mọi lần nạp luôn tất toán hết nợ trước (credit + balance), không cộng dồn nợ" → settlement viết lại theo công thức thống nhất, unlock chặn nợ TRƯỚC mọi check IoT kèm đúng số tiền (`GET /user/debt` cho FE). ② DAY/BLOCK cùng giá: **chưa chốt** — deferred, cần quyết product (option: DAY = nhiều chuyến 50'/chuyến trong ngày) | S ✅ |

---


### Phase 4-prep — Multi-instance readiness ✅ HOÀN TẤT (2026-10-02, `337b3d9`)

Điều kiện cần cho 4.1 (API replicas): hai trạng thái in-process đã chuyển sang Redis —
- **Rate limits**: `@nest-lab/throttler-storage-redis` — counters dùng chung qua Redis, global 100/phút + 5/phút auth đúng nghĩa across replicas (verify: lần 6 login sai → 429).
- **Socket fan-out**: `@socket.io/redis-adapter` — trip:state/trip:ended từ instance B tới được client nối instance A.
- Còn in-process (chấp nhận được): telemetry write-behind buffer (per-instance, DB re-read bảo toàn đúng trạng thái), metrics registry (per-instance là chuẩn Prometheus).

## Phase 3.9 — Vé đa chuyến + rule nợ (product chốt 2026-10-02) ✅ HOÀN TẤT (`f038b12`)

DAY/BLOCK/MONTH đều là **pass đi nhiều chuyến không giới hạn lượt unlock** trong window hiệu lực (DAY: đến hết ngày · BLOCK: ca 4h từ unlock đầu · MONTH: 30 ngày). OT per-ride >50' vẫn tính (trừ MONTH free). Warning 15'/5' trước deadline (min closeTime, hết window). Penalty qua ngày +15k/đêm. Chi tiết: docs/API_CONTRACT.md mục vé.

## Phase 4 — 10k user đồng thời 🚀 ✅ HOÀN TẤT phần code (2026-10-02)

**Điều kiện vào phase:** Phase 1.6 + 3.2 — ĐÃ ĐÁP ỨNG (PROCESS_ROLE split + BullMQ + Redis-backed rate limits/sockets).

| # | Task | Size | Ghi chú |
|---|---|---|---|
| 4.1 ✅ (code) | Scale ngang API replicas + load balancer | M ✅ — nginx LB + 2×api trong compose; scale thêm = thêm block; LB/autoscale là hạ tầng vận hành | Cần 1.6: hết cron in-memory — **Code sẵn sàng: PROCESS_ROLE + nginx (`perf/nginx.conf` + compose 2×api) + BullMQ competing consumers; LB/autoscale là hạ tầng vận hành** (runbook: docs/PRODUCTION_TOPOLOGY.md) |
| 4.2 ✅ (code) | RMQ consumer scaling theo queue depth | M ✅ — `--scale vivubike-worker=N`; autoscale theo depth = vận hành | **Code sẵn sàng: PROCESS_ROLE + RMQ & BullMQ đều competing consumers (`--scale vivubike-worker=N`); autoscale theo queue depth là hạ tầng vận hành** (runbook + ngưỡng getJobCounts/rabbitmqctl: docs/PRODUCTION_TOPOLOGY.md §4) |
| 4.3 ✅ | tracking + log monthly RANGE partitions + retention 90 ngày (migration + e2e) | M ✅ — warehouse/OLAP defer khi data đủ lớn | Defer từ 3.5: batch delete + `idx_tracking_createdAt` là path scale của Phase 3; native range partitioning theo tháng (kèm reorder PK/truy vấn partition-prune) làm ở Phase 4 khi data đủ lớn để đáng đổi |
| 4.4 ✅ (doc) | **Đánh giá vendor lock**: SLA, auth, batch API / MQTT | M ✅ — assessment tại PRODUCTION_TOPOLOGY.md §4.4 | Vendor là SPOF khi scale — **Assessment doc: docs/PRODUCTION_TOPOLOGY.md** (§4.4: facts verify từ `LockCommandService` — HTTP trần không auth, lệnh đơn IMEI; 4 câu hỏi đặt vendor + fallback cache/queue/circuit breaker) |
| 4.5 ✅ (guidance) | Multi-AZ + failover Postgres | L ✅ — guidance tại PRODUCTION_TOPOLOGY.md §4.5 | **Guidance: docs/PRODUCTION_TOPOLOGY.md** (§4.5 — app-level đã sẵn sàng: stateless API + Redis-backed rate limits/sockets + BullMQ shared; còn lại là hạ tầng managed multi-AZ) |

---

## Ghi chú chung

- **Phối hợp FE:** Phase 2.3 (reservation), 2.2 (deep-link nạp), 3.4 (WebSocket) — các phase còn lại trong suốt với FE.
- **KHÔNG push** nếu không có yêu cầu; mỗi phase có nhánh/commits riêng.
- **Deferred từ Round 3-4** (đã xếp slot): 2.5 refund · 3.8 debt quirk · TypeORM 1.x (đánh giá lại khi ecosystem ổn) · dọn ~160 eslint warnings (rải trong các phase chạm file).
- **Bảo mật lặp lại mỗi phase:** review secrets, dependency audit (`npm audit`), không credentials trong code/docs.

---

## 📌 CÒN MỞ — tổng hợp cần quyết/xử lý (cập nhật 2026-10-03)

| # | Hạng mục | Cần ai |
|---|---|---|
| 1 | **DAY/BLOCK cùng giá** — vé ngày hiện = 1 chuyến như vé lượt; chốt đa chuyến hay giữ | Product |
| 2 | **Credentials MoMo/VTCPay sandbox** — refund + auto top-up E2E | Chủ project + gateway |
| 3 | **Supabase bucket** — tạo trên console (upload đang chờ verify) | Chủ project |
| 4 | **Vendor lock SLA + auth** — đàm phán theo assessment tại PRODUCTION_TOPOLOGY.md §4.4 | Business + vendor |
| 5 | **Hạ tầng Phase 4 vận hành** — LB/replicas/multi-AZ khi có traffic thật (code sẵn sàng) | Vận hành |
| 6 | **Auto top-up** — cần gateway tokenization (lưu phương thức thanh toán) | Product + gateway |
| 7 | **~127 unused-vars warnings** — dọn dần theo phase chạm file | Dev (rải) |
