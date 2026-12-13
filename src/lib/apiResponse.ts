export interface ApiEnvelope<T, M = unknown> {
  success: boolean;
  message: string;
  data: T;
  meta?: M;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors?: Record<string, string[]>;
  readonly headers: Headers;

  constructor(message: string, status: number, errors?: Record<string, string[]>, headers?: Headers) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.headers = headers ?? new Headers();
  }
}

const FALLBACK_MESSAGES: Record<number, string> = {
  413: 'Ukuran data yang dikirim terlalu besar.',
  422: 'Data yang dikirim tidak valid. Periksa kembali isian Anda.',
  429: 'Terlalu banyak percobaan. Silakan coba lagi nanti.',
  500: 'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
  502: 'Server tidak dapat dijangkau. Silakan coba lagi nanti.',
  503: 'Layanan sedang tidak tersedia. Silakan coba lagi nanti.',
  504: 'Server tidak dapat dijangkau. Silakan coba lagi nanti.',
};

function fallbackMessage(status: number): string {
  if (status >= 200 && status < 300) {
    return 'Respons server tidak valid.';
  }

  return FALLBACK_MESSAGES[status] ?? `Terjadi kesalahan (HTTP ${status}). Silakan coba lagi.`;
}

function parseEnvelope(body: string): ApiEnvelope<unknown, unknown> | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    typeof (parsed as { success?: unknown }).success !== 'boolean'
  ) {
    return null;
  }

  return parsed as ApiEnvelope<unknown, unknown>;
}

export async function parseApiResponse<T, M = unknown>(response: Response): Promise<ApiEnvelope<T, M>> {
  const body = await response.text();

  if (response.ok && body.trim() === '') {
    return { success: true, message: '', data: null as T };
  }

  const envelope = parseEnvelope(body);

  if (envelope && response.ok && envelope.success) {
    return envelope as ApiEnvelope<T, M>;
  }

  if (envelope) {
    const message =
      typeof envelope.message === 'string' && envelope.message.trim() !== ''
        ? envelope.message
        : fallbackMessage(response.status);

    throw new ApiError(message, response.status, envelope.errors, response.headers);
  }

  throw new ApiError(fallbackMessage(response.status), response.status, undefined, response.headers);
}
