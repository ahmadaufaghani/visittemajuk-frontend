// DOM-free state machine that suppresses the synthetic click fired on mouseup after
// dragging a slider track, without interfering with normal clicks or keyboard activation.

export const DEFAULT_DRAG_THRESHOLD_PX = 6;

export interface SliderDragGuard {
  onMouseDown: (clientX: number, clientY: number, isPrimaryButton: boolean) => void;
  onMouseMove: (clientX: number, clientY: number, primaryButtonHeld: boolean) => void;
  onMouseUp: () => void;
  /**
   * Returns true when a pointer click belongs to a completed mouse drag and should be
   * cancelled in the capture phase. Always clears pending suppression after being checked.
   */
  consumeClickSuppression: (isPointerClick: boolean) => boolean;
  reset: () => void;
}

export function createSliderDragGuard(thresholdPx = DEFAULT_DRAG_THRESHOLD_PX): SliderDragGuard {
  let tracking = false;
  let startX = 0;
  let startY = 0;
  let suppressNextClick = false;

  return {
    onMouseDown(clientX, clientY, isPrimaryButton) {
      if (!isPrimaryButton) {
        return;
      }
      tracking = true;
      startX = clientX;
      startY = clientY;
      suppressNextClick = false;
    },

    onMouseMove(clientX, clientY, primaryButtonHeld) {
      if (!tracking) {
        return;
      }
      if (!primaryButtonHeld) {
        tracking = false;
        return;
      }
      if (!suppressNextClick && Math.hypot(clientX - startX, clientY - startY) >= thresholdPx) {
        suppressNextClick = true;
      }
    },

    onMouseUp() {
      tracking = false;
    },

    consumeClickSuppression(isPointerClick) {
      const shouldSuppress = suppressNextClick && isPointerClick;
      suppressNextClick = false;
      tracking = false;
      return shouldSuppress;
    },

    reset() {
      tracking = false;
      suppressNextClick = false;
    },
  };
}
