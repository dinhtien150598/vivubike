import { describe, expect, it } from 'vitest';
import { isPaginated, wrap } from './api-envelope';

/**
 * Roadmap 3.7 — the envelope contract the frontend depends on
 * (docs/API_CONTRACT.md): services return either a raw value or the
 * shared List<T> shape; the TransformInterceptor relies on isPaginated
 * to split it into { data, meta }.
 */

const listShape = (rows: unknown[]) => ({
  data: rows,
  page: 2,
  pageSize: 20,
  total: 41,
  totalPage: 3,
});

describe('isPaginated', () => {
  it('recognizes the List<T> shape', () => {
    expect(isPaginated(listShape([]))).toBe(true);
    expect(isPaginated(listShape([{ id: 1 }, { id: 2 }]))).toBe(true);
  });

  it('rejects a single object', () => {
    expect(isPaginated({ id: 1, name: 'bike' })).toBe(false);
  });

  it('rejects null and primitives', () => {
    expect(isPaginated(null)).toBe(false);
    expect(isPaginated(undefined)).toBe(false);
    expect(isPaginated(42)).toBe(false);
    expect(isPaginated('a string')).toBe(false);
  });

  it('rejects objects missing any pagination key', () => {
    const { totalPage, ...withoutTotalPage } = listShape([]);
    expect(withoutTotalPage).not.toHaveProperty('totalPage');
    expect(isPaginated(withoutTotalPage)).toBe(false);

    const { page, ...withoutPage } = listShape([]);
    expect(isPaginated(withoutPage)).toBe(false);
  });

  it('rejects shapes whose data is not an array', () => {
    expect(isPaginated({ ...listShape([]), data: 'not-an-array' })).toBe(false);
  });

  it('rejects plain arrays (no pagination keys)', () => {
    expect(isPaginated([{ id: 1 }])).toBe(false);
  });
});

describe('wrap', () => {
  it('splits a List shape into { data: rows, meta: pagination }', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const result = wrap(listShape(rows));
    expect(result).toEqual({
      data: rows,
      meta: { page: 2, pageSize: 20, total: 41, totalPage: 3 },
    });
    // rows are passed through by reference, not copied
    expect(result.data).toBe(rows);
  });

  it('wraps a single object with meta: null', () => {
    const value = { id: 1 };
    expect(wrap(value)).toEqual({ data: value, meta: null });
  });

  it('wraps null with meta: null', () => {
    expect(wrap(null)).toEqual({ data: null, meta: null });
  });

  it('wraps a plain array as data (it is not a List shape)', () => {
    const arr = [{ id: 1 }];
    expect(wrap(arr)).toEqual({ data: arr, meta: null });
  });
});
