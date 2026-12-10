import { createConfirmStore, type ConfirmOptions } from './confirmStore';

export type { ConfirmOptions } from './confirmStore';

/** The one store rendered by ConfirmDialogHost, mounted once at the app root. */
export const confirmStore = createConfirmStore();

/**
 * Opens a confirmation dialog. Confirm runs `onConfirm`; Batal, Escape, and a
 * backdrop click run `onCancel`. A dialog that is still open when this is
 * called again is cancelled first.
 */
export const showConfirm = (options: ConfirmOptions): void => {
  confirmStore.show(options);
};
