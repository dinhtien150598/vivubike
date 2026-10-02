import { List } from './list-response';

export interface PageQuery {
  page?: number | string;
  pageSize?: number | string;
}

/**
 * Single source of truth for list-endpoint pagination math.
 * Replaces the copy-pasted "nPage < 1 … skip = (nPage - 1) * limit"
 * block. NaN-safe: missing/invalid values fall back to page 1.
 */
export function pageParams(query: PageQuery): {
  page: number;
  limit: number;
  skip: number;
} {
  let page = +(query?.page ?? 1);
  if (!Number.isFinite(page) || page < 1) {
    page = 1;
  }
  let limit = +(query?.pageSize ?? 10);
  if (!Number.isFinite(limit) || limit < 1) {
    limit = 10;
  }
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Builds the shared List<T> shape from a findAndCount tuple, keeping
 * the wire format the TransformInterceptor recognizes as paginated.
 */
export function toList<T>(
  rowsAndTotal: [T[], number],
  page: number,
  limit: number,
): List<T> {
  const [data, total] = rowsAndTotal;
  return {
    data,
    total,
    page,
    pageSize: limit,
    totalPage: Math.ceil(total / limit),
  };
}
