export interface PaginatedMeta {
  pagination: {
    last_page: number;
  };
}

export interface PageResult<T, M extends PaginatedMeta> {
  items: T[];
  meta: M;
}

/** `stale`: a newer request replaced this one, so the caller must not use the result. */
export type AllPagesResult<T, M extends PaginatedMeta> =
  | { status: 'done'; items: T[]; meta: M }
  | { status: 'stale' };

/**
 * Loads pages 1 to `last_page` of page 1's response, one after another, all with `perPage`.
 * Before every later page, and after the last one, `isCurrent` decides whether to go on.
 * A failed page rejects the whole load. The result has every item in page order and the
 * meta of the last response.
 */
export async function fetchAllPages<T, M extends PaginatedMeta>(
  fetchPage: (page: number, perPage: number) => Promise<PageResult<T, M>>,
  perPage: number,
  isCurrent: () => boolean,
): Promise<AllPagesResult<T, M>> {
  const first = await fetchPage(1, perPage);
  const lastPage = first.meta.pagination.last_page;
  const items = [...first.items];
  let meta = first.meta;

  for (let page = 2; page <= lastPage; page += 1) {
    if (!isCurrent()) {
      return { status: 'stale' };
    }

    const next = await fetchPage(page, perPage);
    items.push(...next.items);
    meta = next.meta;
  }

  if (!isCurrent()) {
    return { status: 'stale' };
  }

  return { status: 'done', items, meta };
}
