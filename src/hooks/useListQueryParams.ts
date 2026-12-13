import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  buildListQuery,
  correctListQuery,
  readListQuery,
  type ListFilterConfig,
  type ListQueryUpdate,
} from '../utils/listQuery';

const SEARCH_DEBOUNCE_MS = 300;

type WriteMode = 'push' | 'replace';

/**
 * Keeps a public list page's search, filters, and page in the URL. The URL is
 * the source of truth: the returned values are read from it, and every action
 * writes to it. `config` must be a stable (module-level) object.
 *
 * Pair it with `useListQueryCorrection`, which needs the data hook's result.
 */
export function useListQueryParams<K extends string>(config: ListFilterConfig<K>) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const queryString = searchParams.toString();
  const values = useMemo(
    () => readListQuery(new URLSearchParams(queryString), config),
    [config, queryString],
  );
  const [searchDraft, setSearchDraftState] = useState(values.search);

  const latest = useRef({ queryString, search: values.search, searchDraft, setSearchParams });
  latest.current = { queryString, search: values.search, searchDraft, setSearchParams };
  // Query string of the hook's own last write, used to tell it apart from
  // Back/Forward or a link click. Cleared on the next location change.
  const expectedQuery = useRef<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);

  const currentQuery = useCallback(
    () => new URLSearchParams(expectedQuery.current ?? latest.current.queryString),
    [],
  );

  const write = useCallback((next: URLSearchParams, mode: WriteMode) => {
    const nextString = next.toString();

    if (nextString === (expectedQuery.current ?? latest.current.queryString)) {
      return;
    }

    expectedQuery.current = nextString;
    latest.current.setSearchParams(next, { replace: mode === 'replace' });
  }, []);

  const cancelPendingSearch = useCallback(() => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = undefined;
  }, []);

  /** Returns the typed search when it is still waiting for the debounce. */
  const takePendingSearch = useCallback((): string | undefined => {
    if (searchTimer.current === undefined) {
      return undefined;
    }

    cancelPendingSearch();
    const draft = latest.current.searchDraft;

    return draft.trim() === latest.current.search ? undefined : draft;
  }, [cancelPendingSearch]);

  useEffect(() => {
    const expected = expectedQuery.current;
    expectedQuery.current = null;

    if (expected === latest.current.queryString) {
      return;
    }

    // The URL changed from outside the hook: drop the typed search so it is
    // not written back, and show what the URL holds.
    cancelPendingSearch();
    setSearchDraftState(latest.current.search);
  }, [location.key, cancelPendingSearch]);

  useEffect(() => cancelPendingSearch, [cancelPendingSearch]);

  const setSearchDraft = useCallback(
    (value: string) => {
      setSearchDraftState(value);
      latest.current.searchDraft = value;
      cancelPendingSearch();
      searchTimer.current = window.setTimeout(() => {
        searchTimer.current = undefined;

        if (value.trim() !== latest.current.search) {
          write(buildListQuery(currentQuery(), { search: value }), 'replace');
        }
      }, SEARCH_DEBOUNCE_MS);
    },
    [cancelPendingSearch, currentQuery, write],
  );

  const setFilter = useCallback(
    (key: K, value: string) => {
      const update: ListQueryUpdate = { filters: { [key]: value } };
      const search = takePendingSearch();

      if (search !== undefined) {
        update.search = search;
      }

      write(buildListQuery(currentQuery(), update), 'push');
    },
    [currentQuery, takePendingSearch, write],
  );

  const goToPage = useCallback(
    (page: number) => {
      const search = takePendingSearch();
      const update: ListQueryUpdate = search === undefined ? { page } : { search };

      write(buildListQuery(currentQuery(), update), 'push');
    },
    [currentQuery, takePendingSearch, write],
  );

  const reset = useCallback(() => {
    cancelPendingSearch();
    setSearchDraftState('');
    const filters = Object.fromEntries(Object.keys(config).map((key) => [key, '']));

    write(buildListQuery(currentQuery(), { search: '', filters }), 'push');
  }, [cancelPendingSearch, config, currentQuery, write]);

  /** Returns to page 1 without a history entry, e.g. after submitting a form. */
  const resetPage = useCallback(() => {
    write(buildListQuery(currentQuery(), { page: 1 }), 'replace');
  }, [currentQuery, write]);

  return {
    search: values.search,
    page: values.page,
    filters: values.filters,
    searchDraft,
    setSearchDraft,
    setFilter,
    goToPage,
    reset,
    resetPage,
    config,
    queryString,
    write,
  };
}

export type ListQuery<K extends string> = ReturnType<typeof useListQueryParams<K>>;

interface ListQueryStatus<K extends string> {
  isLoading: boolean;
  error: string | null;
  lastPage: number;
  /** Valid values per option filter, or `null` while they are unknown. */
  options?: Partial<Record<K, readonly string[] | null>>;
}

/**
 * Replaces invalid or out-of-range query values in the URL once the data that
 * decides them is known. `isSettled` is false while the shown data does not yet
 * belong to the URL's query or a correction is about to be written, so pages
 * keep showing their loading state instead of a stale or out-of-range result.
 *
 * The data hook must receive exactly `search`, `page`, and `filters` from the
 * list query: if those change without changing the data hook's params, it
 * never reloads and `isSettled` stays false.
 */
export function useListQueryCorrection<K extends string>(
  listQuery: ListQuery<K>,
  status: ListQueryStatus<K>,
) {
  const { config, queryString, write, search, page, filters } = listQuery;
  const queryKey = JSON.stringify([search, page, filters]);
  // The data hooks only flip `isLoading` inside an effect, so right after the
  // query changes they still report the previous result as loaded. Remember
  // which query was last seen loading and trust only a result for that query.
  const loadingQueryKey = useRef<string | null>(null);

  if (status.isLoading) {
    loadingQueryKey.current = queryKey;
  }

  const isCurrent = !status.isLoading && loadingQueryKey.current === queryKey;
  const lastPage = isCurrent && status.error === null ? status.lastPage : null;
  const corrected = correctListQuery(new URLSearchParams(queryString), config, {
    options: status.options as Record<string, readonly string[] | null> | undefined,
    lastPage,
  }).toString();
  const needsCorrection = corrected !== queryString;

  useEffect(() => {
    if (needsCorrection) {
      write(new URLSearchParams(corrected), 'replace');
    }
  }, [corrected, needsCorrection, write]);

  return { isSettled: isCurrent && !needsCorrection };
}
