// DOM-free state behind showConfirm and ConfirmDialogHost.

export interface ConfirmOptions {
  title?: string;
  message: string;
  onConfirm: () => void;
  onCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
}

/** What the host renders. `id` changes with every request, so it can serve as a React key. */
export interface ConfirmRequest {
  id: number;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
}

export interface ConfirmStore {
  /** Opens a request. An open request is cancelled first (its `onCancel` runs). */
  show: (options: ConfirmOptions) => void;
  /** Closes request `id` and runs its `onConfirm`. Ignored when `id` is no longer open. */
  confirm: (id: number) => void;
  /** Closes request `id` and runs its `onCancel`. Ignored when `id` is no longer open. */
  cancel: (id: number) => void;
  getSnapshot: () => ConfirmRequest | null;
  subscribe: (listener: () => void) => () => void;
}

interface OpenRequest {
  request: ConfirmRequest;
  onConfirm: () => void;
  onCancel?: () => void;
}

/**
 * Holds at most one confirmation request. Every request settles once: the
 * first confirm or cancel for its id closes it and later ones are ignored.
 * The request is closed before its callback runs, so a callback may open the
 * next confirmation without that one being closed right away.
 */
export function createConfirmStore(): ConfirmStore {
  let current: OpenRequest | null = null;
  let nextId = 1;
  const listeners = new Set<() => void>();

  const emit = () => {
    listeners.forEach((listener) => listener());
  };

  const take = (id: number): OpenRequest | null => {
    if (!current || current.request.id !== id) {
      return null;
    }
    const taken = current;
    current = null;
    emit();
    return taken;
  };

  return {
    show({
      title = 'Konfirmasi',
      message,
      onConfirm,
      onCancel,
      confirmText = 'Ya',
      cancelText = 'Batal',
    }) {
      // A loop, because the replaced request's onCancel may itself call show().
      while (current) {
        const replaced = current;
        current = null;
        replaced.onCancel?.();
      }
      current = {
        request: { id: nextId++, title, message, confirmText, cancelText },
        onConfirm,
        onCancel,
      };
      emit();
    },
    confirm(id) {
      take(id)?.onConfirm();
    },
    cancel(id) {
      take(id)?.onCancel?.();
    },
    getSnapshot: () => current?.request ?? null,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
