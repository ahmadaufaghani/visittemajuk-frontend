import { useCallback, useState, type SetStateAction } from 'react';
import { useDebounce } from './useDebounce';
import { settleSearch, type AdminListSearchState } from '../utils/adminListSearch';

const ADMIN_LIST_SEARCH_DELAY_MS = 300;

/**
 * A new object for every edit, so a settled draft is told apart by identity: after
 * `reset`, the stale debounced value never matches the draft, even when the
 * text typed next is the same.
 */
interface SearchDraft {
  text: string;
}

const EMPTY_STATE: AdminListSearchState = { search: '', page: 1 };

/**
 * Search box and page of an admin list. The input shows `searchDraft`; the data
 * hook takes `search`, the trimmed draft once it has settled for
 * `ADMIN_LIST_SEARCH_DELAY_MS`, and `page`. A newly applied keyword returns to page 1 in the same render, so the
 * data hook never sees the new keyword with the old page.
 */
export function useAdminListSearch() {
  const [draft, setDraft] = useState<SearchDraft>({ text: '' });
  const settledDraft = useDebounce(draft, ADMIN_LIST_SEARCH_DELAY_MS);
  const [state, setState] = useState<AdminListSearchState>(EMPTY_STATE);

  let current = state;
  if (settledDraft === draft) {
    current = settleSearch(state, draft.text);
    if (current !== state) {
      // Updating state while rendering: React renders again before committing,
      // so no effect runs with the new keyword and the old page.
      setState(current);
    }
  }

  const setSearchDraft = useCallback((text: string) => setDraft({ text }), []);

  const setPage = useCallback((action: SetStateAction<number>) => {
    setState((prev) => ({
      ...prev,
      page: typeof action === 'function' ? action(prev.page) : action,
    }));
  }, []);

  /** Clears the search box and the keyword without waiting, and returns to page 1. */
  const reset = useCallback(() => {
    setDraft({ text: '' });
    setState(EMPTY_STATE);
  }, []);

  return {
    searchDraft: draft.text,
    setSearchDraft,
    search: current.search,
    page: current.page,
    setPage,
    reset,
  };
}
