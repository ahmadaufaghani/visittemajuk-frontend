import { useId, useRef, useSyncExternalStore } from 'react';
import { useModalDialog } from '../hooks/useModalDialog';
import { confirmStore } from '../utils/confirm';
import type { ConfirmRequest } from '../utils/confirmStore';

function ConfirmDialog({ request }: { request: ConfirmRequest }) {
  const titleId = useId();
  const messageId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  // A press that starts inside the panel and ends on the backdrop (e.g. while
  // selecting text) must not count as a backdrop click.
  const pressedOnBackdropRef = useRef(false);
  const cancel = () => confirmStore.cancel(request.id);
  const dialogRef = useModalDialog<HTMLDivElement>({
    isOpen: true,
    onClose: cancel,
    initialFocusRef: cancelButtonRef,
  });

  return (
    <div
      className="fixed inset-0 z-[60] flex bg-black/40 p-4"
      onPointerDown={(event) => {
        pressedOnBackdropRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOnBackdropRef.current && event.target === event.currentTarget) {
          cancel();
        }
        pressedOnBackdropRef.current = false;
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="m-auto w-full max-w-md max-h-full overflow-y-auto overscroll-contain rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-gray-800 break-words">
          {request.title}
        </h2>
        <p id={messageId} className="mt-2 text-sm text-gray-600 whitespace-pre-line break-words">
          {request.message}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={cancel}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          >
            {request.cancelText}
          </button>
          <button
            type="button"
            onClick={() => confirmStore.confirm(request.id)}
            className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            {request.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Renders the dialog requested through `showConfirm`. Mount once at the app root. */
export default function ConfirmDialogHost() {
  const request = useSyncExternalStore(confirmStore.subscribe, confirmStore.getSnapshot);

  // A new key per request remounts the dialog, so focus and scroll lock start over.
  return request ? <ConfirmDialog key={request.id} request={request} /> : null;
}
