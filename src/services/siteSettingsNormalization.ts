import type { SiteSettingsMap } from '../types/siteSettings';

export function normalizeSiteSettings(data: unknown): SiteSettingsMap {
  if (data === null || typeof data !== 'object') {
    return {};
  }

  const prototype = Object.getPrototypeOf(data);
  if (prototype !== Object.prototype && prototype !== null) {
    return {};
  }

  return data as SiteSettingsMap;
}
