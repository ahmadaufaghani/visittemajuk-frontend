// DOM-free message selection behind useApiErrorHandler.

export interface ApiErrorToast {
  message: string;
  /** Fixed toast id, so repeated errors of the same kind show one toast. */
  id?: string;
}

export interface ApiErrorToastInput {
  status: number;
  message: string;
  errors: unknown;
  /** Path at the moment the error is handled, e.g. `window.location.pathname`. */
  path: string;
  /** Whether the admin session is still active right now, read from the current token. */
  hasActiveSession: boolean;
}

const SESSION_EXPIRED_TOAST: ApiErrorToast = {
  message: 'Sesi Anda telah berakhir. Silakan login kembali.',
  id: 'admin-session-expired',
};

const SESSION_RENEWED_TOAST: ApiErrorToast = {
  message: 'Sesi login baru saja diperbarui. Silakan ulangi tindakan Anda.',
  id: 'admin-session-renewed',
};

function isAdminPath(path: string): boolean {
  return path === '/admin' || path.startsWith('/admin/');
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Non-blank string messages from a `{ field: string[] | string }` object, in
 * field order. Anything else, including arrays and nested objects, yields none.
 */
function fieldMessages(errors: unknown): string[] {
  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) {
    return [];
  }
  return Object.values(errors).flatMap((value: unknown) =>
    (Array.isArray(value) ? value : [value]).filter(isNonBlankString),
  );
}

/** Toasts to show for an `ApiError` with the given status, message, and field errors. */
export function selectApiErrorToasts({
  status,
  message,
  errors,
  path,
  hasActiveSession,
}: ApiErrorToastInput): ApiErrorToast[] {
  const fallback: ApiErrorToast = { message: message || `Terjadi kesalahan (${status}). Silakan coba lagi.` };

  if (status === 401) {
    if (!isAdminPath(path)) {
      return [fallback];
    }
    // apiRequest clears an active session before the error reaches the page, so a
    // session that is still active means the request carried an older token.
    return [hasActiveSession ? SESSION_RENEWED_TOAST : SESSION_EXPIRED_TOAST];
  }

  if (status === 422) {
    const messages = fieldMessages(errors);
    if (messages.length > 0) {
      return messages.map((fieldMessage) => ({ message: fieldMessage }));
    }
  }

  return [fallback];
}
