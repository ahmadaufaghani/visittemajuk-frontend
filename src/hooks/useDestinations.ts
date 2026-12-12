import { useCallback, useEffect, useRef, useState } from 'react';
import { getAdminDestinations, getDestinations } from '../services/destinationsApi';
import { fetchAllPages } from '../utils/fetchAllPages';
import type {
  Destination,
  DestinationListMeta,
  DestinationListParams,
} from '../types/destination';

const emptyDestinationListMeta: DestinationListMeta = {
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

interface UseDestinationsOptions {
  params?: DestinationListParams;
  admin?: boolean;
  token?: string | null;
  enabled?: boolean;
  allPages?: boolean;
}

const allPagesPerPage = 50;

export function useDestinations(options: UseDestinationsOptions = {}) {
  const {
    params,
    admin = false,
    token = null,
    enabled = true,
    allPages = false,
  } = options;
  const search = params?.search ?? '';
  const category = params?.category ?? '';
  const page = params?.page ?? 1;
  const perPage = params?.perPage;
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [meta, setMeta] = useState<DestinationListMeta>(emptyDestinationListMeta);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    requestId.current += 1;
    const activeRequestId = requestId.current;

    if (!enabled) {
      setDestinations([]);
      setMeta(emptyDestinationListMeta);
      setIsLoading(false);
      setError(null);
      return;
    }

    if (admin && !token) {
      setDestinations([]);
      setMeta(emptyDestinationListMeta);
      setIsLoading(false);
      setError('Sesi admin tidak valid.');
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
      const fetchDestinations = admin
        ? (params: DestinationListParams) => getAdminDestinations(params, token ?? '')
        : getDestinations;
      let result: { destinations: Destination[]; meta: DestinationListMeta };

      if (allPages) {
        const allPagesResult = await fetchAllPages(
          async (pageNumber, pageSize) => {
            const pageResult = await fetchDestinations({
              ...requestParams,
              page: pageNumber,
              perPage: pageSize,
            });
            return { items: pageResult.destinations, meta: pageResult.meta };
          },
          perPage ?? allPagesPerPage,
          () => activeRequestId === requestId.current,
        );

        if (allPagesResult.status === 'stale') {
          return;
        }

        result = { destinations: allPagesResult.items, meta: allPagesResult.meta };
      } else {
        result = await fetchDestinations(requestParams);
      }

      if (activeRequestId !== requestId.current) {
        return;
      }

      setDestinations(result.destinations);
      setMeta(result.meta);
    } catch {
      if (activeRequestId === requestId.current) {
        setError('Data destinasi belum dapat dimuat.');
      }
    } finally {
      if (activeRequestId === requestId.current) {
        setIsLoading(false);
      }
    }
  }, [admin, allPages, category, enabled, page, perPage, search, token]);

  useEffect(() => {
    void reload();

    // Unmounting or changing the params makes the running load stale: it finishes, but
    // requests no further page and sets no state.
    return () => {
      requestId.current += 1;
    };
  }, [reload]);

  return {
    destinations,
    meta,
    isLoading,
    error,
    reload,
    setDestinations,
  };
}
