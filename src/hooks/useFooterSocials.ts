import { useCallback, useEffect, useRef, useState } from 'react';
import { getAdminFooterSocials, getFooterSocials } from '../services/footerSocialsApi';
import type { FooterSocial } from '../types/footerSocial';

interface UseFooterSocialsOptions {
  admin?: boolean;
  token?: string | null;
}

interface UseFooterSocialsResult {
  socials: FooterSocial[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useFooterSocials(options: UseFooterSocialsOptions = {}): UseFooterSocialsResult {
  const { admin = false, token = null } = options;
  const [socials, setSocials] = useState<FooterSocial[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    requestId.current += 1;
    const activeRequestId = requestId.current;

    if (admin && !token) {
      setSocials([]);
      setIsLoading(false);
      setError('Sesi admin tidak valid.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result =
        admin && token
          ? await getAdminFooterSocials(token)
          : await getFooterSocials();

      if (activeRequestId !== requestId.current) {
        return;
      }

      setSocials(result.socials);
    } catch {
      if (activeRequestId === requestId.current) {
        setError('Daftar media sosial belum dapat dimuat.');
        setSocials([]);
      }
    } finally {
      if (activeRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  }, [admin, token]);

  useEffect(() => {
    void reload();

    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  return { socials, isLoading, error, reload };
}