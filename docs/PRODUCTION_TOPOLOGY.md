# Production Topology — ViVuBike (Phase 4)

Tài liệu hạ tầng cho Phase 4 (10k user đồng thời): sơ đồ triển khai, resource
hints, runbook scale, đánh giá vendor lock (4.4) và guidance multi-AZ (4.5).

Đối chiếu local ↔ production: `docker-compose.yml` ở repo chính là hình thu nhỏ
chạy được của sơ đồ dưới — cùng image, cùng `PROCESS_ROLE`, chỉ thay các service
managed bằng container tương đương.

## 1. Sơ đồ

```
                        Internet
                           │
                    ┌──────▼──────┐
                    │  Load Bal   │  nginx (perf/nginx.conf, :80) local;
                    │  (LB)       │  managed LB (ALB/GCLB) ở prod
                    └──┬───────┬──┘
              HTTP :80 │       │ ws /socket.io/ (upgrade headers)
          ┌────────────▼─┐   ┌─▼──────────────┐
          │ api replica 1│   │ api replica 2  │   ... × N (PROCESS_ROLE=api)
          │ (stateless)  │   │ (stateless)    │   HTTP on PORT, không cron,
          └──────┬───────┘   └──────┬─────────┘   không consumer, không BullMQ
                 │  pgbouncer :5432 (pool transaction, DEFAULT_POOL_SIZE 25)
          ┌──────▼─────────────────▼───────┐
          │ Postgres primary               │  max_connections 200
          │ (+ streaming replica — read    │  DATABASE_REPLICA_URLS cho
          │   statistic/report, Task 3.6)  │  TypeORM replication
          └────────────────────────────────┘

          RMQ (RabbitMQ) ──► M × [ worker process ]  PROCESS_ROLE=worker
                             RMQ consumer + BullMQ workers + cron,
                             health/metrics on PORT+1
                             scale: docker compose up -d --scale vivubike-worker=N

          Redis      ── rate limits (global 100/phút/IP, auth 5/phút),
                        BullMQ queues, socket.io adapter, cache
          Supabase   ── Storage (S3-compatible) — file/ảnh
```

Điểm mấu chốt đã có trong code (Phase 3.2 + 4-prep):

- **API stateless thật**: `PROCESS_ROLE=api` tắt RMQ consumer (`main.ts` không
  bind microservice), tắt BullMQ workers, compose đặt `CRONJOB=false` tắt
  in-process cron → nhân bản api thoải mái.
- **Rate limit + socket fan-out qua Redis** → một user bị throttle đúng 1 lần
  bất kể rơi vào replica nào; `trip:state` từ instance B tới client nối instance A.
- **Worker là competing consumers**: RMQ giao mỗi message cho đúng 1 consumer,
  BullMQ job cũng vậy → thêm worker = thêm thông lượng, không đổi logic.

## 2. Per-box: resource hints, env bắt buộc, healthcheck

| Box | Resource hint | Envs bắt buộc (khác .env chung) | Healthcheck |
|---|---|---|---|
| LB (nginx / managed) | 0.5 vCPU / 512MB local; managed ở prod | — (config: `perf/nginx.conf`) | TCP :80 |
| api × N | **1 vCPU / 1GB mỗi replica, bắt đầu 2, tăng 2–4** theo p95 | `PROCESS_ROLE=api`, `CRONJOB=false`, `PORT=4000`, `POSTGRES_HOST=pgbouncer`, `POSTGRES_PORT=5432`, `DB_POOL_SIZE=40` | `GET /health` trên PORT — 200 khi db+redis ok, 503 khi degrade |
| worker × M | 1 vCPU / 1GB mỗi bản; **scale theo queue depth** (mục 4) | `PROCESS_ROLE=worker`, `CRONJOB=true`, `WORKER_HTTP_PORT` (mặc định PORT+1) | `GET /health` trên PORT+1; `GET /metrics` cho Prometheus |
| pgbouncer | 0.5 vCPU / 256MB | `POOL_MODE=transaction`, `DEFAULT_POOL_SIZE=25`, `MAX_CLIENT_CONN=500` | `PG` query nhẹ hoặc TCP :5432 |
| Postgres primary | 2 vCPU / 4GB khởi điểm | `max_connections=200`; WAL/archive cho PITR | `pg_isready` |
| Postgres replica | bằng primary | `hot_standby=on`, read-only | `pg_isready` + replication lag |
| RabbitMQ | 1 vCPU / 1GB | durable queue (đã set trong code) | management UI :15672 hoặc `rabbitmqctl status` |
| Redis | 1 vCPU / 1GB + persistence (AOF) | `requirepass` | `redis-cli ping` |

Quy tắc pool: tổng client connections = N×`DB_POOL_SIZE` (api) + M×pool (worker)
phải < `MAX_CLIENT_CONN` (500); pgbouncer gom về ≤ 25 server con/user/db trong
transaction mode → Postgres `max_connections=200` dư địa cho admin/backup/replica.

## 3. Load test (perf/load-test.js)

Chạy **chỉ Against local compose** — KHÔNG chạy vào production (đẩy traffic thật
vào hệ thống serving user). Cú pháp:

```bash
docker compose up -d                      # hoặc stack dev thường
npm run load:test -- health 10            # GET /health
npm run load:test -- station 10           # GET /station?page=1&pageSize=20
npm run load:test -- scan 10 --rps 20     # GET /bicycle/scan/<code> + JWT
npm run load:test -- login-storm 10       # POST /auth/login — dò throttler
npm run load:test -- telemetry 15 --rps 20  # POST /lock/message-data — RMQ consumer + batching
```

- Biến môi trường: `E2E_BASE_URL`, `LOAD_CONCURRENCY`, `LOAD_RPS`,
  `LOAD_USER_PHONE`/`LOAD_USER_PASS` (user seeded) hoặc
  `LOAD_ADMIN_USER`/`LOAD_ADMIN_PASS` (admin từ `npm run seed`),
  `LOAD_SCAN_CODE`, `LOAD_TELEMETRY_PROTOCOL=heartbeat|position`,
  `LOAD_TELEMETRY_IMEIS`, `LOAD_LOCK_WEBHOOK_SECRET`. Chi tiết trong header
  của `perf/load-test.js`.
- Output: progress mỗi 2s, tổng kết p50/p95/p99, RPS đạt được, đếm theo trạng
  thái. Exit 0 trừ khi errorRate > 1% (error = network/5xx/4xx bất thường;
  **429 và scan-miss được tách riêng** — đó là hành vi của hệ thống, không phải
  lỗi harness).
- **Trần throttler**: app chặn 100 req/phút/IP toàn cục (login 5/phút), counter
  nằm trong Redis nên ceiling áp cho cả cụm replica. Load 1 IP sẽ thấy 429 — đó là
  dấu hiệu limiter hoạt động, không phải sự cố. Muốn con số thông lượng thô
  vượt trần: tạm nâng limit trong `app.module.ts` hoặc phát traffic từ nhiều
  IP nguồn (`X-Forwarded-For` KHÔNG xoay bucket — app không bật trust proxy).

## 4. Scaling runbook

### 4.1 Thêm api replica

Chỉ cần: một process mới với `PROCESS_ROLE=api`, `CRONJOB=false` + trỏ LB vào
DNS của nó. Không cần dọn state (stateless), không cần warm-up đặc biệt. Local:
copy block `vivubike_api_2` trong compose và thêm `server <tên>:4000` vào
upstream `perf/nginx.conf`. Prod: tăng desired count của ASG/deployment — LB
health check `GET /health` tự rút mới pool.

### 4.2 Thêm worker

```bash
docker compose up -d --scale vivubike-worker=3
```

BullMQ job là competing consumers — N worker ăn chung 1 queue, không trùng.
Khi nào cần thêm: theo dõi queue depth:

- BullMQ: `queue.getJobCounts('waiting','active','delayed')` — bọc trong một
  endpoint admin nhỏ (JWT admin) hoặc cron in metrics ra Prometheus.
- RMQ: `rabbitmqctl list_queues name messages_ready messages_unacknowledged`
  (hoặc management UI :15672).

Ngưỡng gợi ý: `waiting` ổn định > vài trăm trong >5 phút, hoặc
`messages_unacknowledged` chạm prefetch × worker → thêm worker. Nếu thêm worker
mà depth không giảm → nút thắt là DB hoặc vendor (mục 5), không phải số worker.

### 4.3 Khi nào cần partitioning (4.3)

Từ 3.5 đã có write-behind 2s + retention tracking 90 ngày + index. Chuyển sang
native range partitioning (theo tháng, cho bảng tracking/log) khi một trong hai:

- bảng tracking > **10GB** (hoặc > ~50 triệu dòng —threshold mà batch delete +
  index bắt đầu đội),
- query tracking có p95 > **200ms** ở indexing đã tối ưu (xem `pg_stat_statements`).

Trước ngưỡng đó, partition là chi phí (DDL, reorder PK, partition-prune) không
đáng — dữ liệu chưa đủ lớn.

## 5. §4.4 — Vendor assessment (khóa IoT)

Sự kiện đã verify từ code (`src/shared/lock-command/lock-command.service.ts`,
port của util cũ):

- **Outbound là plain HTTP**: `GET/POST {LOCK_NEW_MODEL_URL}/device/{IMEI}{command}`
  — không auth header, không chữ ký/HMAC, không mã hóa tầng ứng dụng.
- **Lệnh đơn IMEI, không batch**: mỗi call đúng 1 khóa — `/unlock` (POST),
  `/status` (POST), `/beacon/search-again` (GET), `/position-interval/{seconds}`
  (POST — điều khiển chu kỳ GPS qua HTTP).
- **Success = HTTP 200 + `data.success` truthy**; mọi transport error được nuốt
  thành `{success:false, error}` (fail-soft, caller tự xử).
- Inbound telemetry: webhook `POST /lock/message-data` — chỉ có optional shared
  secret (`LOCK_WEBHOOK_SECRET`, header `x-api-key`).

Rủi ro: **Spoofing** (ai gói tin tới webhook đều giả được telemetry) + **MITM**
(HTTP trần 2 chiều) + vendor là **SPOF** của toàn luồng rent/return.

Câu hỏi đặt cho vendor (checklist đàm phán):

1. Có auth token/HMAC per-command không? (tối thiểu: ký payload + timestamp để
   chống replay; inbound webhook cần tương tự).
2. SLA uptime + rate limit của server khóa là bao nhiêu, cam kết văn bản?
   (SLA < 99.5% là không đủ cho unlock — luồng doanh thu chính).
3. Có batch commands (nhiều IMEI/request) và webhook retry policy thế nào khi
   phía họ lỗi / phía mình lỗi?
4. Có MQTT/Kafka feed đẩy telemetry thay cho mình poll/POST webhook không?

Khuyến nghị:

- **Trước 10k user**: cần SLA văn bản + auth per-command từ vendor. Không có
  hai thứ đó thì mọi tối ưu khác có trần là trần của vendor.
- **Fallback kỹ thuật (làm được ngay, không phụ thuộc vendor)**:
  cache last-state khóa (Redis) để phục vụ UI khi vendor chậm; xếp hàng lệnh
  outbound qua BullMQ + retry (unlock không drop khi vendor blip); circuit
  breaker quanh HTTP client — hiện đã có *shape* qua `LockCommandService`
  (catch-all `{success:false}`) nhưng chưa có trạng thái open/half-open →
  nâng cấp thành breaker thật khi kịp.

## 6. §4.5 — Multi-AZ guidance

Cấp hạ tầng (quyết định khi chọn cloud, không phải code app):

- **Postgres**: managed multi-AZ (RDS Multi-AZ / Cloud SQL HA pattern) —
  primary AZ-A, standby AZ-B, failover tự động; app chỉ cần connection string
  (khuyến nghị: để proxy/pgbouncer phía managed trước DB để tránh DNS cache
  khi failover). Streaming replica đọc (Task 3.6) đặt ở AZ thứ 3 nếu cần đọc
  tách riêng.
- **RMQ**: quorum queue (≥3 node, ≥2 AZ) hoặc managed MQ (Amazon MQ/Cloud
  PubSub). Quorum queue giữ semantic tương thích với client amqp hiện tại.
- **Redis**: managed (ElastiCache / Memorystore) với replica multi-AZ + tự
  failover; hoặc self-host Sentinel (3 node, 2 AZ). Lưu ý: rate-limit counter
  + BullMQ + socket adapter đều nằm trong Redis — mất Redis là mất cả ba, cần
  persistence (AOF) + giám sát memory.
- **LB**: managed LB có health check `GET /health` cross-AZ; ít nhất 1 api
  replica mỗi AZ.
- **Worker**: ít nhất 1 worker mỗi AZ; RMQ/BullMQ tự cân, không cần thêm cấu hình.

App-level **đã sẵn sàng** cho multi-AZ: api stateless (`PROCESS_ROLE=api`),
rate limit + socket fan-out qua Redis (dùng chung vô tư giữa AZ), BullMQ queue
dùng chung, telemetry write-behind per-instance chấp nhận được (consumer re-read
DB nên không cần session affinity). Còn lại chỉ là hạ tầng: đặt box, nối dây,
bật auto-failover.

## 7. Trách nhiệm ranh giới (4.1/4.2 — code vs vận hành)

- **Code đã xong**: `PROCESS_ROLE` (all/api/worker), nginx config (upstream
  least_conn + websocket upgrade + deny `/metrics`), BullMQ competing
  consumers, rate limit + socket adapter Redis-backed, worker health trên
  PORT+1, compose 2×api + worker fleet scale được.
- **Vận hành/hạ tầng**: LB thật (managed), autoscaling (HPA/ASG theo CPU +
  queue depth), managed Postgres/Redis/MQ, monitoring + alert (Prometheus scrape
  `/metrics`, alert queue depth + p95), multi-AZ wiring.
