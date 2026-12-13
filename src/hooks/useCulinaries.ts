import { useCallback, useEffect, useRef, useState } from 'react';
import { getCulinaries } from '../services/culinariesApi';
import type {
 Culinary,
 CulinaryListParams,
 CulinaryListMeta
} from '../types/culinary';

const emptyCulinaryListMeta: CulinaryListMeta = {
  pagination: {
    current_page: 1,
    per_page: 0,
    last_page: 1,
    total: 0,
    from: null,
    to: null,
  },
  filters: {
    categories: [],
  },
};

interface UseCulinariesOptions {
  params?: CulinaryListParams;
  admin?: boolean;
  token?: string | null;
  enabled?: boolean;
}

export function useCulinaries(options: UseCulinariesOptions = {}) {
  const {
    params,
    enabled = true,
  } = options;
  const search = params?.search ?? '';
  const category = params?.category ?? '';
  const page = params?.page ?? 1;
  const perPage = params?.perPage;
  const [culinaries, setCulinaries] = useState<Culinary[]>([]);
  const [meta, setMeta] = useState<CulinaryListMeta>(emptyCulinaryListMeta);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    requestId.current += 1;
    const activeRequestId = requestId.current;

    if (!enabled) {
      setCulinaries([]);
      setMeta(emptyCulinaryListMeta);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const requestParams = {
        search,
        category,
        page,
        perPage,
      };
      const fetchCulinaries = getCulinaries;
      const result = await fetchCulinaries(requestParams);

      if (activeRequestId !== requestId.current) {
        return;
      }

      setCulinaries(result.culinaries);
      setMeta(result.meta);
    } catch {
      if (activeRequestId === requestId.current) {
        setError('Data kuliner belum dapat dimuat.');
      }
    } finally {
      if (activeRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  }, [category, enabled, page, perPage, search]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    culinaries,
    meta,
    isLoading,
    error,
    reload,
    setCulinaries,
  };
}
