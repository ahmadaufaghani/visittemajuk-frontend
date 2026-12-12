export function buildApiHeaders(body: unknown, token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}
