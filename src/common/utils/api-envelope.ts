/**
 * Standard response envelope for every HTTP endpoint.
 * See docs/API_CONTRACT.md — the frontend depends on these shapes.
 *
 * Success: { data, meta }          — meta is pagination info or null
 * Error:   { data: null, meta: null, error: { statusCode, message, errors? } }
 */
export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPage: number;
}

export interface Envelope<T> {
  data: T;
  meta: PageMeta | null;
}

export interface ErrorEnvelope {
  data: null;
  meta: null;
  error: {
    statusCode: number;
    message: string | string[];
    errors?: unknown[];
  };
}

/**
 * Structural check for the shared List<T> shape returned by list
 * services ({ data, total, page, pageSize, totalPage }) so the
 * TransformInterceptor can split it into { data, meta } without
 * services knowing about the envelope.
 */
export function isPaginated(
  value: unknown,
): value is { data: unknown[] } & PageMeta {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray((value as { data?: unknown }).data) &&
    ['total', 'page', 'pageSize', 'totalPage'].every(
      (key) => key in (value as Record<string, unknown>),
    )
  );
}

export function wrap(data: unknown): Envelope<unknown> {
  if (isPaginated(data)) {
    const { data: rows, page, pageSize, total, totalPage } = data;
    return { data: rows, meta: { page, pageSize, total, totalPage } };
  }
  return { data, meta: null };
}
