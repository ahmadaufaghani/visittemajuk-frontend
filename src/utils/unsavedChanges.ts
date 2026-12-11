export interface PrimaryClickInput {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface NavigationClickGuardInput extends PrimaryClickInput {
  hasUnsavedChanges: boolean;
  currentPathname: string;
  targetPathname: string;
}

export function isPrimaryNavigationClick({
  button,
  metaKey,
  ctrlKey,
  shiftKey,
  altKey,
}: PrimaryClickInput): boolean {
  return !metaKey && !ctrlKey && !shiftKey && !altKey && button === 0;
}

export function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function shouldInterceptNavigationClick({
  hasUnsavedChanges,
  currentPathname,
  targetPathname,
  button,
  metaKey,
  ctrlKey,
  shiftKey,
  altKey,
}: NavigationClickGuardInput): boolean {
  if (!hasUnsavedChanges) {
    return false;
  }

  if (!isPrimaryNavigationClick({ button, metaKey, ctrlKey, shiftKey, altKey })) {
    return false;
  }

  return normalizePathname(currentPathname) !== normalizePathname(targetPathname);
}
