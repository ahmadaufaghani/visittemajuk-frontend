// DOM-free helpers behind useModalDialog.

/**
 * Index to focus when Tab (or Shift+Tab with `shiftKey`) is pressed inside a
 * focus trap of `count` elements, given the index of the focused element
 * (-1 when focus is outside the list).
 *
 * Returns null when the browser's default move stays inside the trap, and -1
 * when the list is empty, so the caller should keep focus on the container.
 */
export function nextTrapIndex(activeIndex: number, count: number, shiftKey: boolean): number | null {
  if (count === 0) {
    return -1;
  }
  const first = 0;
  const last = count - 1;
  if (activeIndex < 0) {
    return shiftKey ? last : first;
  }
  if (shiftKey && activeIndex === first) {
    return last;
  }
  if (!shiftKey && activeIndex === last) {
    return first;
  }
  return null;
}

interface ScrollLockTarget {
  style: { overflow: string };
}

export interface ScrollLock {
  /** Locks scrolling and returns a release function that only counts once. */
  acquire: () => () => void;
}

/**
 * Shared scroll lock counter. The first acquire saves the target's overflow and
 * sets it to `hidden`; the saved value comes back only when the last holder
 * releases, so stacked dialogs do not unlock the page early.
 */
export function createScrollLock(getTarget: () => ScrollLockTarget): ScrollLock {
  let holders = 0;
  let savedOverflow = '';

  return {
    acquire() {
      if (holders === 0) {
        const target = getTarget();
        savedOverflow = target.style.overflow;
        target.style.overflow = 'hidden';
      }
      holders += 1;

      let released = false;
      return () => {
        if (released) {
          return;
        }
        released = true;
        holders -= 1;
        if (holders === 0) {
          getTarget().style.overflow = savedOverflow;
        }
      };
    },
  };
}
