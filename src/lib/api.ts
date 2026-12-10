import { parseApiResponse, type ApiEnvelope } from './apiResponse';

export { ApiError, type ApiEnvelope } from './apiResponse';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const defaultApiBaseUrl = import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:8000/api`
  : '/api';
const API_BASE_URL = (configuredApiBaseUrl || defaultApiBaseUrl).replace(/\/$/, '');

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
}

type UnauthorizedHandler = (requestToken: string) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;

  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export async function apiRequest<T, M = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiEnvelope<T, M>> {
  const headers: Record<string, string> = {};

  const isFormData = options.body instanceof FormData;

  if(!isFormData) {
    headers['Accept'] = 'application/json';
    
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
  }
  
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? 
      undefined 
          : 
      (isFormData ? 
      options.body as FormData 
          : 
      JSON.stringify(options.body)),
  });

  if (response.status === 401 && options.token) {
    unauthorizedHandler?.(options.token);
  }

  return parseApiResponse<T, M>(response);
}
