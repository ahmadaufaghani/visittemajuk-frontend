// DOM-free decisions for the admin sidebar and overlay layer.

interface OverlayFlags {
  status: boolean;
  statusDialogForm: boolean;
}

/**
 * z-index class for the admin sidebar container. The backdrop, the sidebar,
 * and the list pages' dialog forms all sit at z-10, so DOM order decides and
 * the sidebar would cover the backdrop. While a dialog form is shown the
 * sidebar drops to z-0 so the backdrop catches clicks over it.
 */
export function sidebarLayerClass({ status, statusDialogForm }: OverlayFlags): 'z-0' | 'z-10' {
  return status && statusDialogForm ? 'z-0' : 'z-10';
}

interface DrawerFlags {
  status: boolean;
  statusSideBarMobile: boolean;
}

/**
 * Below the xl breakpoint the sidebar is an off-canvas drawer. It slides in
 * only while the overlay is shown for the sidebar itself, not for a dialog
 * form. Uses transform rather than `left` so the xl sticky position is
 * unaffected. The shadow comes only with the open position: a closed drawer
 * ends exactly at the viewport's left edge, so its shadow would show there.
 */
export function sidebarDrawerClass({
  status,
  statusSideBarMobile,
}: DrawerFlags): 'translate-x-0 shadow-lg' | '-translate-x-full' {
  return status && statusSideBarMobile ? 'translate-x-0 shadow-lg' : '-translate-x-full';
}

interface BreakpointCrossing {
  /** Whether the viewport is now at or above the desktop (xl) breakpoint. */
  isDesktop: boolean;
  statusDialogForm: boolean;
}

interface BreakpointCrossingActions {
  closeSideBarMobile: boolean;
  closeBackdrop: boolean;
}

/**
 * What to close when the viewport crosses the desktop breakpoint. Widening
 * past it closes the mobile drawer, since the sidebar is always shown there.
 * The backdrop flag is shared with the list pages' dialog forms, so it is
 * cleared only when no dialog form is open. Narrowing below it changes nothing.
 */
export function desktopBreakpointCrossing({
  isDesktop,
  statusDialogForm,
}: BreakpointCrossing): BreakpointCrossingActions {
  if (!isDesktop) {
    return { closeSideBarMobile: false, closeBackdrop: false };
  }
  return { closeSideBarMobile: true, closeBackdrop: !statusDialogForm };
}
