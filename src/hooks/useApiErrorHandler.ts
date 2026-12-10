import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { ApiError } from '../lib/api';
import { useAuth } from '../contexts/authContextValue';
import { selectApiErrorToasts } from '../utils/apiErrorToasts';

/**
 * Returns a handler that shows toasts for a failed request. A 401 on an admin
 * page only reports the session state; ProtectedRoute does the redirect once
 * the session is cleared.
 */
export function useApiErrorHandler() {
  const { hasActiveSession } = useAuth();

  return useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError)) {
        toast.error('Terjadi kesalahan. Silakan coba lagi.');
        return;
      }

      const toasts = selectApiErrorToasts({
        status: error.status,
        message: error.message,
        errors: error.errors,
        path: window.location.pathname,
        hasActiveSession: hasActiveSession(),
      });

      toasts.forEach(({ message, id }) => toast.error(message, id ? { id } : undefined));
    },
    [hasActiveSession],
  );
}
