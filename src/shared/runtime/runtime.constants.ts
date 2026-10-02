/**
 * Task 3.2 — process role for the API/worker split.
 *
 * The same codebase boots as one of three process types, selected by the
 * PROCESS_ROLE env var:
 *
 *   all    (default) hybrid process — HTTP API on PORT + RMQ consumer +
 *          BullMQ workers. Current pre-split behavior.
 *   api    HTTP API on PORT only — NO RMQ consumer, NO BullMQ workers.
 *          It still PUBLISHES to RabbitMQ (telemetry events for the
 *          worker process) and needs no other change.
 *   worker RMQ consumer + BullMQ workers + legacy crons (with CRONJOB)
 *          + an HTTP listener on PORT + 1 serving /health and /metrics
 *          for the container healthcheck and Prometheus. User traffic
 *          is NOT routed to that port.
 *
 * CRONJOB keeps its existing meaning (run background jobs here?) and
 * combines with PROCESS_ROLE: a clean split deployment runs the api
 * replicas with PROCESS_ROLE=api CRONJOB=false and the worker
 * replica(s) with PROCESS_ROLE=worker CRONJOB=true.
 */
export type ProcessRole = 'all' | 'api' | 'worker';

/** DI token for the resolved ProcessRole (provided by RuntimeModule). */
export const RUNTIME_ROLE = 'RUNTIME_ROLE';

/** Resolve PROCESS_ROLE once — anything unknown falls back to 'all'. */
export function resolveProcessRole(
  value = process.env.PROCESS_ROLE,
): ProcessRole {
  return value === 'api' || value === 'worker' ? value : 'all';
}

/**
 * HTTP port for the worker role's /health + /metrics listener.
 * Default PORT + 1 so a shared .env cannot collide with the api port;
 * WORKER_HTTP_PORT overrides when an operator wants a fixed port.
 */
export function resolveWorkerHttpPort(): number {
  const basePort = Number(process.env.PORT) || 4000;
  return Number(process.env.WORKER_HTTP_PORT) || basePort + 1;
}
