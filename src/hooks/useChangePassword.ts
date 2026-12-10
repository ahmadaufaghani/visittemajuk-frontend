import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../lib/api';
import {
  changePasswordRequest,
  type AuthPayload,
  type ChangePasswordPayload,
} from '../services/authApi';

interface UseChangePasswordResult {
  changePassword: (payload: ChangePasswordPayload) => Promise<AuthPayload | null>;
  isSubmitting: boolean;
  errorMessage: string | null;
  fieldErrors: Record<string, string[]>;
  reset: () => void;
}

export function useChangePassword(token: string | null): UseChangePasswordResult {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  // Set synchronously, so a second call in the same tick (a double click on
  // Simpan) sees it before React re-renders with isSubmitting.
  const inFlightRef = useRef(false);

  const reset = useCallback(() => {
    setErrorMessage(null);
    setFieldErrors({});
  }, []);

  const changePassword = async (payload: ChangePasswordPayload): Promise<AuthPayload | null> => {
    if (inFlightRef.current) {
      return null;
    }
    if (!token) {
      setErrorMessage('Sesi admin tidak valid.');
      return null;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      return await changePasswordRequest(payload, token);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrorMessage(caught.message);
        setFieldErrors(caught.errors ?? {});
        return null;
      }
      setErrorMessage('Password belum dapat diperbarui.');
      return null;
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return { changePassword, isSubmitting, errorMessage, fieldErrors, reset };
}