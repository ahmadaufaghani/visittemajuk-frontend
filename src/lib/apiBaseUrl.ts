export function normalizeApiBaseUrl(configured: string | undefined, defaultBase: string) {
  const apiBase = (configured?.trim() || defaultBase).replace(/\/+$/, '');
  const hasOnlyAuthority = /^(?:https?:)?\/\/[^/]+$/i.test(apiBase);
  const storageBaseUrl = hasOnlyAuthority
    ? apiBase
    : apiBase.replace(/\/api$/, '').replace(/\/+$/, '');

  return { apiBase, storageBaseUrl };
}
