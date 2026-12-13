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

/** Whether the mobile drawer is open: the overlay is shown for the sidebar, not a dialog form. */
export function isSidebarDrawerOpen({ status, statusSideBarMobile }: DrawerFlags): boolean {
  return status && statusSideBarMobile;
}

type SidebarDrawerClass =
  | 'visible translate-x-0 shadow-lg transition-[transform,box-shadow]'
  | 'invisible -translate-x-full transition-[transform,box-shadow,visibility]';

/**
 * Below the xl breakpoint the sidebar is an off-canvas drawer. It slides in
 * only while the overlay is shown for the sidebar itself, not for a dialog
 * form. Uses transform rather than `left` so the xl sticky position is
 * unaffected. The shadow comes only with the open position: a closed drawer
 * ends exactly at the viewport's left edge, so its shadow would show there.
 *
 * A closed drawer is `invisible`, which takes it and everything in it out of
 * the Tab order and the accessibility tree. Only the closing side transitions
 * `visibility`, so the drawer stays visible for the whole slide out and turns
 * hidden when it ends. Opening switches to `visible` at once, so focus can move
 * into the drawer in the same frame. The caller cancels this at xl with
 * `xl:visible`.
 */
export function sidebarDrawerClass(flags: DrawerFlags): SidebarDrawerClass {
  return isSidebarDrawerOpen(flags)
    ? 'visible translate-x-0 shadow-lg transition-[transform,box-shadow]'
    : 'invisible -translate-x-full transition-[transform,box-shadow,visibility]';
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

interface DrawerOpenChange {
  wasOpen: boolean;
  isOpen: boolean;
}

/**
 * Where keyboard focus goes when the mobile drawer opens or closes. Opening
 * moves focus to the drawer's first focusable element, so Escape (handled on
 * the drawer itself) reaches it. Closing returns focus to the button that
 * opens the drawer, whichever way it was closed.
 */
export function drawerFocusAction({
  wasOpen,
  isOpen,
}: DrawerOpenChange): 'focus-first' | 'restore-opener' | 'none' {
  if (wasOpen === isOpen) {
    return 'none';
  }
  return isOpen ? 'focus-first' : 'restore-opener';
}

interface DrawerKeyDown {
  key: string;
  isOpen: boolean;
  defaultPrevented: boolean;
}

/**
 * Whether a keydown on the drawer container closes the drawer. Only Escape
 * does, only while the mobile drawer is open, and not when a handler deeper in
 * the drawer already claimed the key with `preventDefault()`.
 */
export function shouldCloseDrawerOnKeyDown({ key, isOpen, defaultPrevented }: DrawerKeyDown): boolean {
  return key === 'Escape' && isOpen && !defaultPrevented;
}
