#!/usr/bin/env node
/**
 * ViVuBike load-test harness — plain Node, ZERO dependencies.
 *
 * Uses global fetch (Node >= 18; repo dev machine runs 24) + a small
 * stdlib concurrency pool. No artillery/autocannon on purpose: one
 * file, no install step, same shapes the e2e suite exercises.
 *
 * Usage:
 *   npm run load:test -- <mode> [durationSec] [--rps N]
 *   node perf/load-test.js <mode> [durationSec] [--rps N]
 *
 * Modes:
 *   health        GET  /health                       — liveness round-trip (db+redis probe)
 *   station       GET  /station?page=1&pageSize=20   — public read path (DB query + envelope)
 *   scan          GET  /bicycle/scan/<code> (JWT)    — auth + DB lookup; full vendor-stub path
 *                                                    only if a Lock with that code is seeded
 *                                                    (default code hits the DB-miss path -> 400
 *                                                    counted as `miss`, not error)
 *   login-storm   POST /auth/login                  — throttler check: login is 5/min, global
 *                                                    default 100/min per IP; 429 is the EXPECTED
 *                                                    outcome, wrong-creds 401 is an error
 *   telemetry     POST /lock/message-data           — lock webhook: Log insert + write-behind
 *                                                    buffer + RMQ emit -> validates the worker
 *                                                    consumer + batching under load (needs the
 *                                                    webhook reachable; sends x-api-key when
 *                                                    LOCK_WEBHOOK_SECRET is set)
 *
 * Env (all optional):
 *   E2E_BASE_URL            default http://localhost:4000
 *   LOAD_CONCURRENCY        in-flight ceiling,        default 8 (4 for login-storm)
 *   LOAD_RPS                requests/second target    default: mode-specific (20 for
 *                           scan/telemetry, unlimited for health/station/login-storm)
 *   LOAD_USER_PHONE / LOAD_USER_PASS   seeded regular user (preferred)
 *   LOAD_ADMIN_USER / LOAD_ADMIN_PASS  admin fallback, default admin / admin123
 *                           (npm run seed creates the admin from ADMIN_USERNAME /
 *                           ADMIN_PASSWORD in .env — pass those here if non-default)
 *   LOAD_SCAN_CODE          default E2E-LOAD-1
 *   LOAD_TELEMETRY_PROTOCOL heartbeat | position      default heartbeat (position also
 *                           emits sync_bicycle_in_station per packet — heavier consumer path)
 *   LOAD_TELEMETRY_IMEIS    IMEI pool size            default 50 (0 = unique IMEI per request)
 *   LOAD_LOCK_WEBHOOK_SECRET  or LOCK_WEBHOOK_SECRET  sent as x-api-key when the app has
 *                           LOCK_WEBHOOK_SECRET set
 *   LOAD_TIMEOUT_MS         per-request timeout       default 10000
 *
 * Output: progress line every 2s, then p50/p95/p99, achieved RPS, status
 * breakdown, error rate. Exit code 0 unless errorRate > 1% (errors =
 * network + 5xx + unexpected 4xx; 429 throttled and scan misses are
 * reported separately — they are system-under-test behavior, not
 * harness failures).
 *
 * RUN AGAINST THE LOCAL COMPOSE STACK ONLY — never against production
 * (see docs/PRODUCTION_TOPOLOGY.md for the why and the how).
 *
 * NOTE ON THE RATE LIMITER: the app enforces 100 req/min per IP global
 * (5/min on /auth/login), Redis-backed across replicas. A single-IP
 * load run saturates it: watch the `429` counter. For raw capacity
 * numbers past the ceiling, temporarily raise the throttler limit in
 * app.module.ts or spread source IPs — X-Forwarded-For does NOT rotate
 * the bucket (the app does not enable trust proxy).
 */

'use strict';

const BASE_URL = (process.env.E2E_BASE_URL || 'http://localhost:4000').replace(/\/+$/, '');
const TIMEOUT_MS = Number(process.env.LOAD_TIMEOUT_MS || 10_000);

const MODES = ['health', 'station', 'scan', 'login-storm', 'telemetry'];

// ---------- tiny utils ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now();

function percentile(sortedAsc, p) {
  if (!sortedAsc.length) return 0;
  const idx = Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1);
  return sortedAsc[Math.min(idx, sortedAsc.length - 1)];
}

function argValue(flag, argv) {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
}

// ---------- request layer ----------

/**
 * One request. Never throws — resolves { ok, status, ms, kind, json? }
 * where kind ∈ ok|throttled|miss|forbidden|unauthorized|client|server|network.
 * Pass parse:true to also get the response body as JSON (login only —
 * the hot loop skips parsing on purpose).
 */
async function once({ path, method = 'GET', body, headers = {}, expectMiss = false, parse = false }) {
  const started = now();
  let status = 0;
  let json = null;
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = res.status;
    // Drain the body so the socket is freed back (keep-alive pooling).
    json = parse ? await res.json().catch(() => null) : await res.arrayBuffer();
  } catch {
    return { ok: false, status, ms: now() - started, kind: 'network' };
  }
  const ms = now() - started;

  if (status >= 200 && status < 300) return { ok: true, status, ms, kind: 'ok', json };
  if (status === 429) return { ok: false, status, ms, kind: 'throttled' };
  if (status === 401) return { ok: false, status, ms, kind: 'unauthorized' };
  if (status === 403) return { ok: false, status, ms, kind: 'forbidden' };
  if (expectMiss && (status === 400 || status === 404))
    return { ok: false, status, ms, kind: 'miss' };
  if (status >= 500) return { ok: false, status, ms, kind: 'server' };
  return { ok: false, status, ms, kind: 'client' };
}

// ---------- auth ----------

/** Login once, return the JWT (envelope shape: { data: { token } }). */
async function login() {
  const usernameOrPhone = process.env.LOAD_USER_PHONE || process.env.LOAD_ADMIN_USER || 'admin';
  const password = process.env.LOAD_USER_PASS || process.env.LOAD_ADMIN_PASS || 'admin123';
  const res = await once({
    path: '/auth/login',
    method: 'POST',
    body: { usernameOrPhone, password },
    parse: true,
  });
  if (res.kind === 'throttled')
    fatal(
      `login throttled (429 — auth limiter is 5/min). Wait 60s and retry, or run a mode that needs no JWT.`,
    );
  if (!res.ok)
    fatal(
      `login failed (HTTP ${res.status}, kind ${res.kind}) with user "${usernameOrPhone}". ` +
        `Check LOAD_USER_PHONE/LOAD_USER_PASS or LOAD_ADMIN_USER/LOAD_ADMIN_PASS against the seeded users (npm run seed uses ADMIN_USERNAME/ADMIN_PASSWORD from .env).`,
    );
  const token = res.json?.data?.token;
  if (!token) fatal('login 2xx but no data.token in the envelope — unexpected API shape');
  return token;
}

// ---------- telemetry payload ----------

function buildImeiPool(size) {
  if (size === 0) return null; // unique IMEI per request
  const pool = [];
  for (let i = 0; i < size; i++) pool.push(`8600000000${String(1000 + i).padStart(4, '0')}`);
  return pool;
}

/** Vendor-shaped packet: { IMEI, message: { protocol, data: { data: {...} } } }. */
function telemetryBody(protocol, imei) {
  const inner = {
    voltage: Number((3.6 + Math.random() * 0.5).toFixed(2)),
    gsmsignal: 15 + Math.floor(Math.random() * 15),
  };
  if (protocol === 'position') {
    inner.lat = Number((21.0278 + (Math.random() - 0.5) * 0.01).toFixed(6));
    inner.lon = Number((105.8342 + (Math.random() - 0.5) * 0.01).toFixed(6));
  } else {
    inner.locked = Math.random() < 0.5 ? 'locked' : 'unlocked';
  }
  return { IMEI: imei, message: { protocol, data: { data: inner } } };
}

// ---------- stats ----------

function newStats() {
  return {
    total: 0,
    latencies: [],
    kind: { ok: 0, throttled: 0, miss: 0, forbidden: 0, unauthorized: 0, client: 0, server: 0, network: 0 },
    lastPrint: now(),
  };
}

function record(stats, r) {
  stats.total += 1;
  stats.latencies.push(r.ms);
  stats.kind[r.kind] = (stats.kind[r.kind] || 0) + 1;
}

function errorCount(stats) {
  const k = stats.kind;
  return k.server + k.network + k.client + k.unauthorized + k.forbidden;
}

// ---------- engine ----------

async function runLoad({ mode, durationSec, rps, concurrency, makeRequest }) {
  const stats = newStats();
  const start = now();
  const deadline = start + durationSec * 1000;
  // Even slot stagger across workers: GLOBAL slot s fires at start +
  // s*(1000/rps) ms; worker w takes slots s = k*C + w. Each worker's
  // interval is C*(1000/rps), so C workers land exactly rps requests/s
  // — open-loop pacing with in-flight bounded by C.
  const slotMs = rps ? 1000 / rps : 0;

  async function worker(w) {
    let k = 0;
    for (;;) {
      if (slotMs) {
        const fireAt = start + (k * concurrency + w) * slotMs;
        if (fireAt >= deadline) return;
        const wait = fireAt - now();
        if (wait > 0) await sleep(wait);
      } else if (now() >= deadline) {
        return;
      }
      k += 1;
      record(stats, await makeRequest());
    }
  }

  const workers = [];
  for (let w = 0; w < concurrency; w++) workers.push(worker(w).catch((e) => void e));

  // Progress line every 2s.
  const printer = setInterval(() => {
    if (now() - stats.lastPrint < 2000) return;
    stats.lastPrint = now();
    const elapsed = (now() - start) / 1000;
    const sorted = [...stats.latencies].sort((a, b) => a - b);
    const k = stats.kind;
    process.stdout.write(
      `  [t=${elapsed.toFixed(0).padStart(3)}s] req=${String(stats.total).padStart(6)} ` +
        `rps=${(stats.total / elapsed).toFixed(1).padStart(7)} ` +
        `ok=${k.ok} 429=${k.throttled} miss=${k.miss} err=${errorCount(stats)} ` +
        `p50=${percentile(sorted, 50)}ms p95=${percentile(sorted, 95)}ms\n`,
    );
  }, 500);

  await Promise.all(workers);
  clearInterval(printer);

  const elapsed = (now() - start) / 1000;
  return { stats, elapsed };
}

// ---------- output ----------

function fatal(msg) {
  console.error(`\nload-test: ${msg}`);
  process.exit(2);
}

function summarize(mode, { stats, elapsed }, target, concurrency) {
  const sorted = [...stats.latencies].sort((a, b) => a - b);
  const k = stats.kind;
  const errs = errorCount(stats);
  const errRate = stats.total ? errs / stats.total : 0;
  const line = '-'.repeat(58);
  console.log(`\n${line}`);
  console.log(
    `load test: ${mode}   target rps: ${target || 'unbounded'}   concurrency: ${concurrency}`,
  );
  console.log(`${line}`);
  console.log(
    `  duration      ${elapsed.toFixed(1)}s    requests  ${stats.total}    ` +
      `achieved  ${(stats.total / Math.max(elapsed, 0.001)).toFixed(1)} rps`,
  );
  console.log(
    `  ok 2xx        ${k.ok}` +
      `    throttled 429  ${k.throttled}` +
      `    miss 400/404   ${k.miss}`,
  );
  console.log(
    `  errors        ${errs}  (server ${k.server}, network ${k.network}, ` +
      `client ${k.client}, unauthorized ${k.unauthorized}, forbidden ${k.forbidden})`,
  );
  console.log(
    `  latency ms    p50 ${percentile(sorted, 50)}   p95 ${percentile(sorted, 95)}   p99 ${percentile(
      sorted,
      99,
    )}   max ${sorted.length ? sorted[sorted.length - 1] : 0}`,
  );
  if (k.throttled > 0)
    console.log(
      `  note          429 x${k.throttled} — global rate limiter (100/min/IP, login 5/min). ` +
        `Expected past the ceiling; raise the limit for raw capacity numbers (see header).`,
    );
  if (k.miss > 0 && k.ok === 0 && mode === 'scan')
    console.log(
      `  note          every scan missed (DB-miss path). Seed a Lock with code ` +
        `"${process.env.LOAD_SCAN_CODE || 'E2E-LOAD-1'}" to exercise the full vendor-stub path.`,
    );
  if (k.forbidden > 0 && mode === 'telemetry')
    console.log(
      `  note          403 — the app has LOCK_WEBHOOK_SECRET set; pass it via ` +
        `LOAD_LOCK_WEBHOOK_SECRET (or LOCK_WEBHOOK_SECRET).`,
    );
  console.log(`  error rate    ${(errRate * 100).toFixed(2)}%  (threshold 1%)`);
  console.log(`${line}`);
  process.exitCode = errRate > 0.01 ? 1 : 0;
}

// ---------- mode builders ----------

function buildMode(mode, token) {
  const webhookHeaders = {};
  const webhookSecret = process.env.LOAD_LOCK_WEBHOOK_SECRET || process.env.LOCK_WEBHOOK_SECRET;
  if (webhookSecret) webhookHeaders['x-api-key'] = webhookSecret;

  switch (mode) {
    case 'health':
      return { make: () => once({ path: '/health' }) };
    case 'station':
      return { make: () => once({ path: '/station?page=1&pageSize=20' }) };
    case 'scan': {
      const code = process.env.LOAD_SCAN_CODE || 'E2E-LOAD-1';
      return {
        make: () =>
          once({
            path: `/bicycle/scan/${code}`,
            headers: { authorization: `Bearer ${token}` },
            // 400/404 = DB miss (default code is not seeded) — counted as
            // miss, not error: the round-trip under test still happened
            expectMiss: true,
          }),
      };
    }
    case 'login-storm': {
      const usernameOrPhone =
        process.env.LOAD_USER_PHONE || process.env.LOAD_ADMIN_USER || 'admin';
      const password = process.env.LOAD_USER_PASS || process.env.LOAD_ADMIN_PASS || 'admin123';
      return {
        make: () =>
          once({
            path: '/auth/login',
            method: 'POST',
            body: { usernameOrPhone, password },
          }),
      };
    }
    case 'telemetry': {
      const protocol = process.env.LOAD_TELEMETRY_PROTOCOL || 'heartbeat';
      if (!['heartbeat', 'position'].includes(protocol))
        fatal(`LOAD_TELEMETRY_PROTOCOL must be heartbeat or position (got "${protocol}")`);
      const pool = buildImeiPool(
        process.env.LOAD_TELEMETRY_IMEIS !== undefined
          ? Number(process.env.LOAD_TELEMETRY_IMEIS)
          : 50,
      );
      let seq = 0;
      return {
        make: () => {
          const imei = pool ? pool[seq++ % pool.length] : `860000${String(seq++).padStart(9, '0')}`;
          return once({
            path: '/lock/message-data',
            method: 'POST',
            headers: webhookHeaders,
            body: telemetryBody(protocol, imei),
          });
        },
      };
    }
    default:
      fatal(`unknown mode "${mode}" — expected one of: ${MODES.join(', ')}`);
  }
}

// ---------- main ----------

async function main() {
  const argv = process.argv.slice(2);
  const mode = argv[0];
  if (!mode || !MODES.includes(mode))
    fatal(`usage: node perf/load-test.js <mode> [durationSec] [--rps N]\nmodes: ${MODES.join(', ')}`);
  const durationSec = Number(argv[1]) > 0 ? Number(argv[1]) : 10;
  const rpsFlag = Number(argValue('--rps', argv)) || Number(process.env.LOAD_RPS) || 0;
  const concurrency =
    Number(process.env.LOAD_CONCURRENCY) || (mode === 'login-storm' ? 4 : 8);

  console.log(`ViVuBike load test -> ${BASE_URL}   mode=${mode} duration=${durationSec}s ` +
    `rps=${rpsFlag || 'unbounded'} concurrency=${concurrency}`);

  // Preflight: app must be up before we measure anything.
  const pre = await once({ path: '/health' });
  if (!pre.ok && pre.kind === 'network')
    fatal(`app unreachable at ${BASE_URL} — start the stack first (docker compose up -d)`);

  const token = mode === 'scan' ? await login() : null;
  const { make } = buildMode(mode, token);

  const result = await runLoad({
    mode,
    durationSec,
    rps: rpsFlag || undefined,
    concurrency,
    makeRequest: make,
  });
  summarize(mode, result, rpsFlag || undefined, concurrency);
}

main().catch((e) => fatal(e && e.stack ? e.stack : String(e)));
