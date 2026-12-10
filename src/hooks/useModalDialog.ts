import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { createScrollLock, nextTrapIndex } from '../utils/modalDialog';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

// One counter for every dialog on the page, so stacked dialogs share the lock.
const bodyScrollLock = createScrollLock(() => document.body);

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.tabIndex >= 0 && element.getClientRects().length > 0,
  );
}

interface UseModalDialogOptions {
  /** Whether the dialog is shown. Focus, trap, and scroll lock follow this flag. */
  isOpen: boolean;
  /** Called on Escape. Backdrop and close buttons stay the caller's job. */
  onClose: () => void;
  /** While true, Escape is swallowed without calling `onClose`, e.g. during a submit. */
  isCloseBlocked?: boolean;
  /** Element to focus on open. Defaults to the first focusable element in the container. */
  initialFocusRef?: RefObject<HTMLElement>;
}

/**
 * Keyboard and scroll behavior for a custom modal dialog. Attach the returned
 * ref to the dialog container (the element with `role="dialog"`).
 *
 * While `isOpen` is true the hook:
 * - remembers the element that had focus, then focuses `initialFocusRef` or the
 *   first focusable element (the container itself when there is none);
 * - keeps Tab and Shift+Tab inside the container, wrapping at both ends and
 *   skipping disabled or hidden elements;
 * - handles Escape with `preventDefault()`, calling `onClose` unless
 *   `isCloseBlocked` is true;
 * - locks `body` scrolling through a shared counter.
 *
 * When `isOpen` turns false or the component unmounts, the scroll lock is
 * released and focus returns to the remembered element if it is still in the
 * document, without scrolling the page.
 *
 * `onClose`, `isCloseBlocked`, and `initialFocusRef` are read through refs, so
 * they may change on every render without re-running any of this.
 */
export function useModalDialog<T extends HTMLElement = HTMLDivElement>({
  isOpen,
  onClose,
  isCloseBlocked = false,
  initialFocusRef,
}: UseModalDialogOptions): RefObject<T> {
  const containerRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  const isCloseBlockedRef = useRef(isCloseBlocked);
  const latestInitialFocusRef = useRef(initialFocusRef);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    isCloseBlockedRef.current = isCloseBlocked;
    latestInitialFocusRef.current = initialFocusRef;
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const releaseScrollLock = bodyScrollLock.acquire();

    const container = containerRef.current;
    if (container) {
      const target = latestInitialFocusRef.current?.current ?? getFocusableElements(container)[0];
      if (target) {
        target.focus();
      } else {
        if (!container.hasAttribute('tabindex')) {
          container.setAttribute('tabindex', '-1');
        }
        container.focus();
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (event.defaultPrevented) {
          return;
        }
        event.preventDefault();
        if (!isCloseBlockedRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }
      const currentContainer = containerRef.current;
      if (!currentContainer) {
        return;
      }
      const focusable = getFocusableElements(currentContainer);
      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);
      const nextIndex = nextTrapIndex(activeIndex, focusable.length, event.shiftKey);
      if (nextIndex === null) {
        return;
      }
      event.preventDefault();
      if (nextIndex === -1) {
        currentContainer.focus();
      } else {
        focusable[nextIndex].focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      releaseScrollLock();
      // preventScroll keeps the page where it was before the dialog opened.
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  return containerRef;
}
