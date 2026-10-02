import * as bcrypt from 'bcrypt';
import { Queue } from 'bullmq';
import { Pool } from 'pg';

/**
 * External HTTP e2e helpers — real app + real DB, no Nest testing module.
 *
 * The specs are pure HTTP (fetch) + SQL (pg): they never import src/**.
 * Fixtures are inserted straight into Postgres with unique random
 * suffixes so every spec is independent and parallel-safe (vitest runs
 * spec files concurrently against one shared DB).
 *
 * Rows are left behind on purpose (CI DB is disposable); only the pg
 * pool is closed in afterAll via closeDb().
 */

export const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:4000';

// The app pins TZ=UTC in main.ts; the test process must agree or every
// timestamp read back from Postgres shifts by the local UTC offset
// (timestamptz-free columns + node-postgres local-time parsing).
process.env.TZ = 'UTC';

/** BLOCK ticket price (seeded, src/modules/ticket/ticket.constant.ts). */
export const BLOCK_PRICE = 50_000;
/** DAY ticket price (seeded — same default as BLOCK). */
export const DAY_PRICE = 50_000;
/** MONTH ticket price (seeded). */
export const MONTH_PRICE = 300_000;
/** Referral reward points (src/modules/rent/rent.constant.ts). */
export const REFERRAL_REWARD_POINTS = 50_000;
/** Overday penalty (env OVERDAY_PENALTY_POINTS, default 15000). */
export const OVERDAY_PENALTY_POINTS = 15_000;
/** Default fixture wallet balance. */
export const FIXTURE_POINTS = 500_000;
/** Statuses as stored in the DB (enum columns are plain text). */
export const RENT_STATUS = {
  PENDING_RENT: 'PENDING_RENT',
  ACTIVE: 'ACTIVE',
  TEMPORARY: 'TEMPORARY',
  PENDING_RETURN: 'PENDING_RETURN',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export const BICYCLE_STATUS = {
  LOCKED: 'LOCKED',
  UNLOCKED: 'UNLOCKED',
  PENDING_RENT: 'PENDING_RENT',
  RENTAL: 'RENTAL',
  TEMPORARY: 'TEMPORARY',
  RESERVED: 'RESERVED',
} as const;

// ======== HTTP ========

export interface ApiResponse<T = any> {
  status: number;
  body: T;
  headers: Record<string, string>;
}

async function request(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  token?: string,
): Promise<ApiResponse> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    // unlock/end can block on a few internal vendor attempts; keep a
    // ceiling well under the per-test timeout
    signal: AbortSignal.timeout(25_000),
  });
  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text };
  }
  const flat: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    flat[k] = v;
  });
  return { status: res.status, body: parsed, headers: flat };
}

/** Thin JSON fetch wrapper around the app under test. */
export const api = {
  get: (path: string, token?: string) => request('GET', path, undefined, token),
  post: (path: string, body?: unknown, token?: string) =>
    request('POST', path, body, token),
};

/**
 * Success = any 2xx: Nest's @Post handlers answer 201 by default (no
 * @HttpCode overrides anywhere in src), GETs answer 200.
 */
export function isOk(res: ApiResponse): boolean {
  return res.status >= 200 && res.status < 300;
}

/**
 * Flattened error text of an envelope error response — the real message
 * lives in `error.errors[]` (HttpExceptionFilter: message -> errors[],
 * error -> message), so assertions go through this.
 */
export function errorText(res: ApiResponse): string {
  const err = res.body?.error;
  if (!err) return JSON.stringify(res.body);
  return [err.message, ...(err.errors ?? [])].filter(Boolean).join(' | ');
}

// ======== DB ========

function buildConnectionString(): string {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  // Defaults mirror the local docker-compose (host port 54322); CI
  // overrides via POSTGRES_* (service published on 5432).
  const host = process.env.POSTGRES_HOST || 'localhost';
  const port = process.env.POSTGRES_PORT || '54322';
  const user = process.env.POSTGRES_USER || 'admin';
  const password = process.env.POSTGRES_PASSWORD || 'admin123';
  const database = process.env.POSTGRES_DB || 'vivubike-dev';
  return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(
    password,
  )}@${host}:${port}/${database}`;
}

let pool: Pool | null = null;

/** Shared lazy pg pool (one per vitest worker process). */
export function db(): Pool {
  if (!pool) pool = new Pool({ connectionString: buildConnectionString() });
  return pool;
}

export async function query<T = any>(
  sql: string,
  params?: unknown[],
): Promise<T[]> {
  const res = await db().query(sql, params as any[]);
  return res.rows as T[];
}

/** Idempotent — call in every spec's afterAll. */
export async function closeDb(): Promise<void> {
  if (pool) {
    const p = pool;
    pool = null;
    await p.end().catch(() => undefined);
  }
}

// ======== polling ========

export interface WaitForOptions {
  timeoutMs?: number;
  intervalMs?: number;
}

/**
 * Poll `fn` until it resolves truthy; resolve with that value. Telemetry
 * rides RMQ (POST /lock/message-data -> flush -> emit -> consumer), so
 * state lands asynchronously — default budget 15s / 500ms.
 */
export async function waitFor<T>(
  fn: () => Promise<T | null | undefined | false | void>,
  { timeoutMs = 15_000, intervalMs = 500 }: WaitForOptions = {},
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let last: T | null | undefined | false | void;
  for (;;) {
    last = await fn();
    if (last) return last as T;
    if (Date.now() >= deadline) {
      throw new Error(
        `waitFor: condition not met within ${timeoutMs}ms (last: ${JSON.stringify(
          last ?? null,
        )})`,
      );
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

// ======== fixtures ========

let counter = 0;

/** Unique per-process suffix — parallel vitest files never collide. */
export function uniqueSuffix(tag: string): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${tag}-${Date.now().toString(36)}${process.pid.toString(36)}${counter}${rand}`;
}

const E2E_PASSWORD = 'E2e-Passw0rd!';
// hash once, reuse for every fixture user (compare cost is on the app)
const E2E_PASSWORD_HASH = bcrypt.hashSync(E2E_PASSWORD, 4);

export interface UserFixture {
  id: number;
  phone: string;
  password: string;
  token: string;
  referralCode: string | null;
}

/** phone format accepted by the app's VN phone check (090 + 7 digits). */
function randomPhone(): string {
  let rest = '';
  for (let i = 0; i < 7; i++) rest += Math.floor(Math.random() * 10);
  return `090${rest}`;
}

const tokenCache = new Map<string, string>();

/**
 * POST /auth/login is throttled to 5 req/min/IP and parallel spec
 * files log in ~8 fixture users at once. Rather than hammering the
 * 429 (blocked attempts still count inside the fixed 60s window, so
 * retries pile up at every window rollover and can starve a file past
 * its hook timeout), the workers queue on a tiny Postgres-side slot
 * allocator: one login goes out at most every 12.5s (< 5/min), in
 * creation order. The 429 retry below is only a safety net.
 */
const LOGIN_SPACING_MS = 12_500;
let gateReady: Promise<void> | null = null;

function ensureLoginGate(): Promise<void> {
  if (!gateReady) {
    gateReady = (async () => {
      // six workers race the CREATE TABLE — serialize via advisory lock
      // (catalog unique-index errors otherwise kill the losers)
      await query('SELECT pg_advisory_lock(812345001)');
      try {
        await query(
          `CREATE TABLE IF NOT EXISTS e2e_login_gate (
             id int PRIMARY KEY CHECK (id = 1),
             next_slot_at timestamptz NOT NULL DEFAULT to_timestamp(0)
           )`,
        );
        await query(
          'INSERT INTO e2e_login_gate (id) VALUES (1) ON CONFLICT (id) DO NOTHING',
        );
      } finally {
        await query('SELECT pg_advisory_unlock(812345001)');
      }
    })().catch((e) => {
      gateReady = null;
      throw e;
    });
  }
  return gateReady;
}

/** Atomically claim the next login slot; resolves once that slot begins. */
async function waitForLoginSlot(): Promise<void> {
  const rows = await query<{ slot_start: Date }>(
    `WITH updated AS (
       UPDATE e2e_login_gate
          SET next_slot_at = GREATEST(next_slot_at, now()) +
              make_interval(secs => $1 / 1000.0)
        WHERE id = 1
        RETURNING next_slot_at - make_interval(secs => $1 / 1000.0) AS slot_start
     )
     SELECT slot_start FROM updated`,
    [LOGIN_SPACING_MS],
  );
  const waitMs = new Date(rows[0].slot_start).getTime() - Date.now();
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
}

export async function login(phone: string, password: string): Promise<string> {
  const cached = tokenCache.get(phone);
  if (cached) return cached;

  await ensureLoginGate();
  const deadline = Date.now() + 120_000;
  for (;;) {
    await waitForLoginSlot();
    const res = await api.post('/auth/login', {
      usernameOrPhone: phone,
      password,
    });
    if (isOk(res) && res.body?.data?.token) {
      tokenCache.set(phone, res.body.data.token);
      return res.body.data.token;
    }
    if (res.status === 429 && Date.now() < deadline) {
      // safety net only — the gate should prevent this
      await new Promise((r) => setTimeout(r, 8_000 + Math.random() * 7_000));
      continue;
    }
    throw new Error(
      `login failed for ${phone}: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }
}

export interface CreateUserOptions {
  points?: number;
  /** set on the user row so others can POST /referral/apply with it */
  referralCode?: string;
}

/** Insert a KYC-verified user with a funded wallet, then login via API. */
export async function createUserFixture(
  tag: string,
  opts: CreateUserOptions = {},
): Promise<UserFixture> {
  const phone = randomPhone();
  const points = opts.points ?? FIXTURE_POINTS;
  const rows = await query<{ id: number }>(
    `INSERT INTO "user"
       (phone, username, email, "fullName", points, password,
        "isVerifyKyc", "isVerifyPhone", status, "referralCode")
     VALUES ($1, $2, $3, $4, $5, $6, true, true, 'ACTIVE', $7)
     RETURNING id`,
    [
      phone,
      `e2e_${phone}`,
      `${phone}@e2e.local`,
      `E2E ${tag}`,
      points,
      E2E_PASSWORD_HASH,
      opts.referralCode ?? null,
    ],
  );
  const token = await login(phone, E2E_PASSWORD);
  return {
    id: rows[0].id,
    phone,
    password: E2E_PASSWORD,
    token,
    referralCode: opts.referralCode ?? null,
  };
}

export interface BikeFixture {
  bicycleId: number;
  lockId: number;
  imei: string;
  stationId: number;
  code: string;
}

/** Shared station coordinates (Hanoi). Telemetry packets reuse them so
 * the lock never drifts away from its station (endRent re-checks). */
export const STATION_COORDS = { lat: 21.02833, long: 105.85417 };

/**
 * Find-or-create the shared e2e station, then insert a LOCKED bicycle
 * with a new-model lock: fresh heartbeat + beacon (both gates re-check
 * recency at unlock), battery 80, lock closed at the station.
 */
export async function createBikeFixture(
  tag: string,
  index = 1,
): Promise<BikeFixture> {
  const stationName = 'E2E Station ViVu';
  const existing = await query<{ id: number }>(
    'SELECT id FROM station WHERE name = $1 ORDER BY id LIMIT 1',
    [stationName],
  );
  let stationId: number;
  if (existing.length) {
    stationId = existing[0].id;
  } else {
    const inserted = await query<{ id: number }>(
      `INSERT INTO station
         (name, description, lat, "long", address, parking, park_limit,
          "openTime", "closeTime", "isActive")
       VALUES ($1, 'e2e fixture station', $2, $3, 'E2E address', 10, 20,
               '00:00', '23:59', true)
       RETURNING id`,
      [stationName, STATION_COORDS.lat, STATION_COORDS.long],
    );
    stationId = inserted[0].id;
  }

  const suffix = uniqueSuffix(tag);
  const bicycleRows = await query<{ id: number }>(
    `INSERT INTO bicycle (name, "licensePlate", status, "isActive", "stationId")
     VALUES ($1, $2, 'LOCKED', true, $3)
     RETURNING id`,
    [`E2E bike ${suffix}`, `E2E-${suffix}-${index}`, stationId],
  );
  const bicycleId = bicycleRows[0].id;

  const imei = `E2E${suffix}${index}`;
  const code = `E2E-QR-${suffix}-${index}`;
  const lockRows = await query<{ id: number }>(
    `INSERT INTO lock
       (code, "IMEI", battery, "isLocked", "isNewModel", lat, "long",
        "lastHeartbeatSent", "lastBeaconSent", "lastConnectedAt",
        "isCharge", "isActive", "bicycleId")
     VALUES ($1, $2, 80, true, true, $3, $4, NOW(), NOW(), NOW(),
             false, true, $5)
     RETURNING id`,
    [code, imei, STATION_COORDS.lat, STATION_COORDS.long, bicycleId],
  );

  return { bicycleId, lockId: lockRows[0].id, imei, stationId, code };
}

// ======== telemetry (the vendor stand-in) ========

export function telemetryPacket(imei: string, locked: 'unlocked' | 'locked') {
  return {
    IMEI: imei,
    message: {
      // protocol names must match ProtocolLock (lock.constant.ts)
      protocol: locked === 'unlocked' ? 'unlock' : 'lock',
      data: {
        data: {
          locked,
          voltage: 4.08,
          gsmsignal: 20,
          lat: STATION_COORDS.lat,
          lon: STATION_COORDS.long,
        },
      },
    },
  };
}

/** POST /lock/message-data — no auth (LOCK_WEBHOOK_SECRET unset). */
export async function sendTelemetry(
  imei: string,
  locked: 'unlocked' | 'locked',
): Promise<ApiResponse> {
  return api.post('/lock/message-data', telemetryPacket(imei, locked));
}

// ======== trip primitives ========

export async function getRentRow(rentId: number): Promise<any | undefined> {
  const rows = await query('SELECT * FROM rent WHERE id = $1', [rentId]);
  return rows[0];
}

export async function getBicycleRow(
  bicycleId: number,
): Promise<any | undefined> {
  const rows = await query('SELECT * FROM bicycle WHERE id = $1', [bicycleId]);
  return rows[0];
}

export async function getUserRow(userId: number): Promise<any | undefined> {
  const rows = await query('SELECT * FROM "user" WHERE id = $1', [userId]);
  return rows[0];
}

/** Poll until the rent row reaches one of `statuses`; returns the row. */
export async function waitForRentStatus(
  rentId: number,
  statuses: string[],
  opts: WaitForOptions = {},
): Promise<any> {
  return waitFor(async () => {
    const rent = await getRentRow(rentId);
    return rent && statuses.includes(rent.status) ? rent : null;
  }, opts);
}

/**
 * Unlock with the vendor unreachable => rent lands PENDING_RENT (the
 * vendor HTTP call fail-softs). Assert-light: returns the envelope body.
 */
export async function unlockToPendingRent(
  token: string,
  bicycleId: number,
  extra: Record<string, unknown> = {},
): Promise<any> {
  const res = await api.post(
    '/bicycle/unlock',
    {
      bicycleId,
      ticketType: 'BLOCK',
      lat: STATION_COORDS.lat,
      long: STATION_COORDS.long,
      ...extra,
    },
    token,
  );
  if (!isOk(res)) {
    throw new Error(`unlock failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

/**
 * Telemetry step with one at-least-once retry: vendor packets are
 * fire-and-forget webhooks, and one can be lost under load (observed
 * locally). If the state change does not land in 8s, re-send like the
 * vendor would, then wait out the rest of the budget.
 */
export async function telemetryUntil(
  imei: string,
  locked: 'unlocked' | 'locked',
  rentId: number,
  status: string,
): Promise<any> {
  await sendTelemetry(imei, locked);
  try {
    return await waitForRentStatus(rentId, [status], { timeoutMs: 8_000 });
  } catch {
    await sendTelemetry(imei, locked);
    return waitForRentStatus(rentId, [status]);
  }
}

/**
 * Full trip: unlock (PENDING_RENT) -> telemetry unlock (ACTIVE) ->
 * telemetry lock (TEMPORARY) -> end (COMPLETED). Returns the end-rent
 * response body plus the rent id.
 */
export async function completeTrip(
  user: { token: string },
  bike: BikeFixture,
  extraUnlock: Record<string, unknown> = {},
): Promise<{ rentId: number; end: any; unlock: any }> {
  const unlock = await unlockToPendingRent(
    user.token,
    bike.bicycleId,
    extraUnlock,
  );
  await telemetryUntil(bike.imei, 'unlocked', unlock.id, RENT_STATUS.ACTIVE);

  await telemetryUntil(bike.imei, 'locked', unlock.id, RENT_STATUS.TEMPORARY);

  const endRes = await api.post(
    '/rent/end',
    {
      bicycleId: bike.bicycleId,
      location: { lat: STATION_COORDS.lat, long: STATION_COORDS.long },
      stationId: bike.stationId,
    },
    user.token,
  );
  if (!isOk(endRes)) {
    throw new Error(
      `end rent failed: ${endRes.status} ${JSON.stringify(endRes.body)}`,
    );
  }
  return { rentId: unlock.id, end: endRes.body.data, unlock };
}

// ======== BullMQ (manual enqueue for sweeper specs) ========

let tripMaintenanceQueue: Queue | null = null;

function bullmqConnection() {
  // Defaults mirror the local docker-compose (host port 6377 +
  // --requirepass redispass). CI overrides REDIS_PORT=6379 and sets
  // REDIS_PASSWORD='' (CI redis has no password) — '' maps to undefined.
  const host = process.env.REDIS_HOST || 'localhost';
  const port = Number(process.env.REDIS_PORT) || 6377;
  const rawPassword = process.env.REDIS_PASSWORD;
  const password =
    rawPassword === undefined ? 'redispass' : rawPassword || undefined;
  return { host, port, password };
}

/**
 * Enqueue a one-off job on the app's trip-maintenance queue — the same
 * BullMQ queue the running app's TripMaintenanceService worker consumes
 * (maintenance worker handles 'overday-penalty-sweep' etc.). Sweeper
 * specs use this to trigger a sweep on demand instead of waiting out
 * the repeatable cadence (hourly).
 */
export async function enqueueTripJob(
  name: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  if (!tripMaintenanceQueue) {
    tripMaintenanceQueue = new Queue('trip-maintenance', {
      connection: bullmqConnection(),
    });
  }
  await tripMaintenanceQueue.add(name, data, {
    removeOnComplete: true,
    attempts: 1,
  });
}
