/** The search keyword an admin list sends and the page it is on. */
export interface AdminListSearchState {
  search: string;
  page: number;
}

/**
 * Applies a settled search draft: a trimmed keyword that differs from the
 * applied one replaces it and returns to page 1. Otherwise `state` is returned
 * as is, so the page stays put.
 */
export function settleSearch(state: AdminListSearchState, draft: string): AdminListSearchState {
  const search = draft.trim();

  return search === state.search ? state : { search, page: 1 };
}
