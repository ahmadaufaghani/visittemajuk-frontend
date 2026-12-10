import type { Destination } from '../types/destination';

export type DestinationLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; destination: Destination }
  | { status: 'not-found' }
  | { status: 'failed' };

// Matched by name rather than `instanceof ApiError` so this module stays free of
// `lib/api`, which reads `import.meta.env` at load time.
function isApiNotFound(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'ApiError' &&
    (error as Error & { status?: unknown }).status === 404
  );
}

export function destinationLoadFromError(error: unknown): DestinationLoadState {
  return isApiNotFound(error) ? { status: 'not-found' } : { status: 'failed' };
}

function arrayOrEmpty<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function destinationLoadFromData(data: unknown): DestinationLoadState {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { status: 'failed' };
  }

  const destination = data as Destination;

  return {
    status: 'loaded',
    destination: {
      ...destination,
      galleries: arrayOrEmpty(destination.galleries),
      facilities: arrayOrEmpty(destination.facilities),
      activities: arrayOrEmpty(destination.activities),
      tips: arrayOrEmpty(destination.tips),
    },
  };
}
