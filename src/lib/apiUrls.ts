import { normalizeApiBaseUrl } from './apiBaseUrl';

const defaultApiBase = import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:8000/api`
  : '/api';

export const { apiBase, storageBaseUrl } = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL,
  defaultApiBase,
);
