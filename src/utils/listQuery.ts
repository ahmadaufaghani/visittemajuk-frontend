const STRICT_POSITIVE_INTEGER = /^[1-9]\d*$/;

export function parsePageParam(raw: string | null): number | null {
  if (raw === null || !STRICT_POSITIVE_INTEGER.test(raw)) {
    return null;
  }

  const page = Number(raw);

  return Number.isSafeInteger(page) ? page : null;
}

const RATING_PATTERN = /^[1-5]$/;

export function parseRatingParam(raw: string | null): number | null {
  return raw !== null && RATING_PATTERN.test(raw) ? Number(raw) : null;
}

export const ARTICLE_SORTS = ['latest', 'oldest'] as const;

export type ArticleSort = (typeof ARTICLE_SORTS)[number];

export function parseSortParam(raw: string | null): ArticleSort | null {
  return ARTICLE_SORTS.find((sort) => sort === raw) ?? null;
}

export function matchFilterOption(raw: string, options: readonly string[]): string | null {
  const needle = raw.trim().toLowerCase();

  if (needle === '') {
    return null;
  }

  return options.find((option) => option.trim().toLowerCase() === needle) ?? null;
}

export interface ListQueryUpdate {
  search?: string;
  filters?: Readonly<Record<string, string>>;
  page?: number;
}

function setOrDelete(query: URLSearchParams, key: string, value: string) {
  const trimmed = value.trim();

  if (trimmed === '') {
    query.delete(key);
  } else {
    query.set(key, trimmed);
  }
}

/**
 * Builds the URL query for a user action. Changing the search or any filter
 * always returns to page 1, and page 1 is written without a `page` key.
 */
export function buildListQuery(current: URLSearchParams, update: ListQueryUpdate): URLSearchParams {
  const next = new URLSearchParams(current);

  if (update.search !== undefined) {
    setOrDelete(next, 'search', update.search);
  }

  for (const [key, value] of Object.entries(update.filters ?? {})) {
    setOrDelete(next, key, value);
  }

  if (update.search !== undefined || update.filters !== undefined) {
    next.delete('page');
  }

  if (update.page !== undefined) {
    if (update.page > 1) {
      next.set('page', String(update.page));
    } else {
      next.delete('page');
    }
  }

  return next;
}

/**
 * How a filter key is validated: `rating` and `sort` are checked against fixed
 * rules, while `option` values are checked against a list that arrives with data.
 */
export type ListFilterKind = 'option' | 'rating' | 'sort';

export type ListFilterConfig<K extends string = string> = Readonly<Record<K, ListFilterKind>>;

export interface ListQueryValues<K extends string = string> {
  search: string;
  page: number;
  filters: Record<K, string>;
}

function readFilter(kind: ListFilterKind, raw: string | null): string {
  switch (kind) {
    case 'rating':
      return String(parseRatingParam(raw) ?? '');
    case 'sort':
      return parseSortParam(raw) ?? '';
    case 'option':
      return raw?.trim() ?? '';
  }
}

/**
 * Reads the values to send to the data hooks. Option filters pass through as
 * written until their list of valid values is known.
 */
export function readListQuery<K extends string>(
  query: URLSearchParams,
  config: ListFilterConfig<K>,
): ListQueryValues<K> {
  const filters = {} as Record<K, string>;

  for (const key of Object.keys(config) as K[]) {
    filters[key] = readFilter(config[key], query.get(key));
  }

  return {
    search: query.get('search')?.trim() ?? '',
    page: parsePageParam(query.get('page')) ?? 1,
    filters,
  };
}

export interface ListQueryCorrectionContext {
  /** Valid values per option filter; `null` or absent while still unknown. */
  options?: Readonly<Record<string, readonly string[] | null>>;
  /** Last page of a response that loaded successfully for the current query. */
  lastPage?: number | null;
}

/**
 * Returns the query the URL should hold: invalid or redundant values are
 * dropped, option filters take their canonical spelling, and a page past the
 * last page is clamped. Applying it twice gives the same result.
 */
export function correctListQuery(
  query: URLSearchParams,
  config: ListFilterConfig,
  context: ListQueryCorrectionContext = {},
): URLSearchParams {
  const next = new URLSearchParams(query);
  let filterDropped = false;

  const rawSearch = next.get('search');
  if (rawSearch !== null) {
    setOrDelete(next, 'search', rawSearch);
  }

  for (const [key, kind] of Object.entries(config)) {
    const raw = next.get(key);

    if (raw === null) {
      continue;
    }

    if (kind === 'option') {
      const options = context.options?.[key];

      if (!options) {
        continue;
      }

      const canonical = matchFilterOption(raw, options);

      if (canonical === null) {
        next.delete(key);
        filterDropped = true;
      } else if (canonical !== raw) {
        next.set(key, canonical);
      }

      continue;
    }

    if (readFilter(kind, raw) === '') {
      next.delete(key);
    }
  }

  const page = parsePageParam(next.get('page'));
  const lastPage = context.lastPage ?? null;

  if (filterDropped || page === null || page === 1) {
    next.delete('page');
  } else if (lastPage !== null && page > lastPage) {
    if (lastPage > 1) {
      next.set('page', String(lastPage));
    } else {
      next.delete('page');
    }
  }

  return next;
}
