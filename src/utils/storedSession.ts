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
  // An empty stored value means no session, like a removed key.
  const normalizedStoredToken = storedToken || null;

  if (normalizedStoredToken === activeToken) {
    return 'ignore';
  }

  if (normalizedStoredToken === null) {
    return activeToken ? 'clear' : 'ignore';
  }

  return 'adopt';
}
