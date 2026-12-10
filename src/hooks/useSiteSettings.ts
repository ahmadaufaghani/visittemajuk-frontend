import { useCallback, useEffect, useRef, useState } from 'react';
import { getSiteSettings } from '../services/siteSettingsApi';
import type { SiteSettingsMap } from '../types/siteSettings';

interface UseSiteSettingsResult {
  settings: SiteSettingsMap;
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useSiteSettings(): UseSiteSettingsResult {
  const [settings, setSettings] = useState<SiteSettingsMap>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    requestId.current += 1;
    const activeRequestId = requestId.current;

    setIsLoading(true);
    setError(null);
    try {
      const result = await getSiteSettings();
      if (activeRequestId !== requestId.current) {
        return;
      }
      setSettings(result ?? {});
    } catch {
      if (activeRequestId === requestId.current) {
        setError('Pengaturan situs belum dapat dimuat.');
        setSettings({});
      }
    } finally {
      if (activeRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void reload();

    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  return { settings, isLoading, error, reload };
}

export function useSiteSetting<K extends keyof SiteSettingsMap>(
  key: K,
): { value: SiteSettingsMap[K] | undefined; isLoading: boolean; error: string | null } {
  const { settings, isLoading, error } = useSiteSettings();

  return {
    value: settings[key],
    isLoading,
    error,
  };
}