// DOM-free route matching for the admin layout's sidebar and topbar title.

const ADMIN_INDEX_PATH = '/admin';
const ADMIN_FALLBACK_TITLE = 'Admin Panel';
export const ADMIN_DEFAULT_PATH = '/admin/settings';

export interface AdminRoute {
  /** Absolute path, e.g. `/admin/culinary/additional`. */
  path: string;
  /** Sidebar label. */
  title: string;
  /** Topbar title; defaults to `title`. */
  headerTitle?: string;
  /** Also matches the `/admin` index route exactly. */
  isIndex?: boolean;
  subMenu?: readonly AdminRoute[];
}

// Single source for the sidebar, its active state, and the topbar title.
// Index 0 has no submenu because `idOpenedSubMenu === 0` means closed.
export const ADMIN_ROUTES = [
  { title: 'Beranda & Footer', path: ADMIN_DEFAULT_PATH, isIndex: true },
  {
    title: 'Destinasi',
    headerTitle: 'Manajemen Destinasi',
    path: '/admin/destinations',
  },
  {
    title: 'Akomodasi',
    headerTitle: 'Manajemen Akomodasi',
    path: '/admin/accommodations',
  },
  {
    title: 'Transportasi',
    path: '/admin/transportations',
    subMenu: [{ title: 'Informasi Tambahan', path: '/admin/transportations/information' }],
  },
  {
    title: 'Kuliner',
    path: '/admin/culinary',
    subMenu: [{ title: 'Kuliner Khas', path: '/admin/culinary/additional' }],
  },
  {
    title: 'Spot Foto',
    path: '/admin/photo-spots',
    subMenu: [{ title: 'Tips Fotografi', path: '/admin/photo-spots/photography-tips' }],
  },
  {
    title: 'Ulasan',
    headerTitle: 'Manajemen Ulasan',
    path: '/admin/reviews',
  },
  { title: 'Artikel', path: '/admin/articles' },
] as const satisfies readonly AdminRoute[];

export type AdminMenuPath = (typeof ADMIN_ROUTES)[number]['path'];

function normalizeAdminPath(pathname: string): string {
  return pathname.replace(/\/+$/, '').toLowerCase() || '/';
}

function matchesNormalizedPath(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * The most specific route (parent or submenu entry) that the pathname falls
 * under, matched per path segment so a slug such as `culinary` under
 * `/admin/destinations/edit/` never matches the culinary module.
 */
function findAdminRoute(
  routes: readonly AdminRoute[],
  pathname: string,
): AdminRoute | undefined {
  const normalized = normalizeAdminPath(pathname);
  if (normalized === ADMIN_INDEX_PATH) {
    return routes.find((route) => route.isIndex);
  }

  let best: AdminRoute | undefined;
  let bestLength = -1;
  for (const route of routes) {
    for (const candidate of [route, ...(route.subMenu ?? [])]) {
      const candidatePath = normalizeAdminPath(candidate.path);
      if (
        matchesNormalizedPath(normalized, candidatePath) &&
        candidatePath.length > bestLength
      ) {
        best = candidate;
        bestLength = candidatePath.length;
      }
    }
  }
  return best;
}

export function adminHeaderTitle(routes: readonly AdminRoute[], pathname: string): string {
  const route = findAdminRoute(routes, pathname);
  return route ? route.headerTitle ?? route.title : ADMIN_FALLBACK_TITLE;
}

/**
 * Whether a sidebar entry is highlighted: the matched route itself, or the
 * parent of a matched submenu entry.
 */
export function isAdminRouteActive(
  routes: readonly AdminRoute[],
  route: AdminRoute,
  pathname: string,
): boolean {
  const matched = findAdminRoute(routes, pathname);
  if (!matched) return false;
  return matched === route || (route.subMenu?.includes(matched) ?? false);
}

/**
 * Index of the menu entry whose submenu stays open after the pathname
 * changes. `0` means closed, so the first entry must not have a submenu.
 * A submenu route (or an add or edit route below it) opens its parent's
 * submenu; otherwise the open submenu stays open only while the pathname is
 * still under its parent entry, so Back to another module closes it.
 */
export function openedSubMenuAfterNavigation(
  routes: readonly AdminRoute[],
  pathname: string,
  openedIndex: number,
): number {
  const matched = findAdminRoute(routes, pathname);
  const ownerIndex = matched
    ? routes.findIndex((route) => route.subMenu?.includes(matched))
    : -1;
  if (ownerIndex !== -1) return ownerIndex;

  const opened = routes[openedIndex];
  if (opened?.subMenu?.length && matched === opened) {
    return openedIndex;
  }
  return 0;
}
