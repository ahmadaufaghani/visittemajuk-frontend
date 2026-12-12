import { useEffect } from 'react';
import { createScrollLock } from '../utils/modalDialog';

// One counter across modal dialogs and the admin drawer so stacked overlays
// keep body scrolling locked until the last one closes.
const bodyScrollLock = createScrollLock(() => document.body);

/**
 * Locks `document.body` scrolling while `isLocked` is true via the shared
 * counter, releasing it when `isLocked` turns false or on unmount.
 */
export function useBodyScrollLock(isLocked: boolean): void {
  useEffect(() => {
    if (!isLocked) {
      return;
    }
    return bodyScrollLock.acquire();
  }, [isLocked]);
}
