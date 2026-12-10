export type StoredSessionChange = 'ignore' | 'clear' | 'adopt';

/**
 * Decides how a tab reacts when another tab changes the stored admin token.
 * All tabs in one browser share a single admin session, so a removed token ends this
 * tab's session and a different token replaces it.
 */
export function resolveStoredSessionChange(
  activeToken: string | null,
  storedToken: string | null,
): StoredSessionChange {
  const stored = storedToken || null;

  if (stored === activeToken) {
    return 'ignore';
  }

  if (stored === null) {
    return activeToken ? 'clear' : 'ignore';
  }

  return 'adopt';
}
