// DOM-free active route matching for the public Navbar.

function normalizeNavbarPath(path: string): string {
  return path.replace(/\/+$/, '').toLowerCase() || '/';
}

export function isNavbarRouteActive(pathname: string, itemPath: string): boolean {
  const current = normalizeNavbarPath(pathname);
  const target = normalizeNavbarPath(itemPath);

  if (target === '/') {
    return current === '/';
  }

  return current === target || current.startsWith(`${target}/`);
}
