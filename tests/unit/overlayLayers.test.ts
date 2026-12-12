import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  desktopBreakpointCrossing,
  drawerFocusAction,
  isSidebarDrawerOpen,
  shouldCloseDrawerOnKeyDown,
  sidebarDrawerClass,
  sidebarLayerClass,
} from '../../src/utils/overlayLayers.ts';

describe('sidebarLayerClass', () => {
  it('drops the sidebar below the backdrop while a dialog form is open', () => {
    assert.equal(sidebarLayerClass({ status: true, statusDialogForm: true }), 'z-0');
  });

  it('keeps the sidebar on the backdrop layer when only the drawer is open', () => {
    assert.equal(sidebarLayerClass({ status: true, statusDialogForm: false }), 'z-10');
  });

  it('keeps the sidebar on the backdrop layer when no overlay is shown', () => {
    assert.equal(sidebarLayerClass({ status: false, statusDialogForm: false }), 'z-10');
  });

  it('ignores a stale dialog flag once the overlay is closed', () => {
    assert.equal(sidebarLayerClass({ status: false, statusDialogForm: true }), 'z-10');
  });
});

describe('isSidebarDrawerOpen', () => {
  it('returns true only when both the overlay and mobile sidebar flags are active', () => {
    assert.equal(isSidebarDrawerOpen({ status: true, statusSideBarMobile: true }), true);
    assert.equal(isSidebarDrawerOpen({ status: false, statusSideBarMobile: true }), false);
    assert.equal(isSidebarDrawerOpen({ status: true, statusSideBarMobile: false }), false);
    assert.equal(isSidebarDrawerOpen({ status: false, statusSideBarMobile: false }), false);
  });
});

describe('sidebarDrawerClass', () => {
  it('slides the drawer into view, visible at once, with its shadow when the mobile sidebar is open', () => {
    assert.equal(
      sidebarDrawerClass({ status: true, statusSideBarMobile: true }),
      'visible translate-x-0 shadow-lg transition-[transform,box-shadow]',
    );
  });

  it('hides the drawer off-screen once its slide ends when no overlay is shown', () => {
    assert.equal(
      sidebarDrawerClass({ status: false, statusSideBarMobile: false }),
      'invisible -translate-x-full transition-[transform,box-shadow,visibility]',
    );
  });

  it('keeps the drawer hidden while the overlay belongs to a dialog form', () => {
    assert.equal(
      sidebarDrawerClass({ status: true, statusSideBarMobile: false }),
      'invisible -translate-x-full transition-[transform,box-shadow,visibility]',
    );
  });

  it('ignores a stale sidebar flag once the overlay is closed', () => {
    assert.equal(
      sidebarDrawerClass({ status: false, statusSideBarMobile: true }),
      'invisible -translate-x-full transition-[transform,box-shadow,visibility]',
    );
  });
});

describe('desktopBreakpointCrossing', () => {
  it('closes the drawer and the backdrop when widening past the breakpoint with no dialog form open', () => {
    assert.deepEqual(desktopBreakpointCrossing({ isDesktop: true, statusDialogForm: false }), {
      closeSideBarMobile: true,
      closeBackdrop: true,
    });
  });

  it('closes the drawer but keeps the backdrop of an open dialog form when widening past the breakpoint', () => {
    assert.deepEqual(desktopBreakpointCrossing({ isDesktop: true, statusDialogForm: true }), {
      closeSideBarMobile: true,
      closeBackdrop: false,
    });
  });

  it('changes nothing when narrowing below the breakpoint with no dialog form open', () => {
    assert.deepEqual(desktopBreakpointCrossing({ isDesktop: false, statusDialogForm: false }), {
      closeSideBarMobile: false,
      closeBackdrop: false,
    });
  });

  it('changes nothing when narrowing below the breakpoint with a dialog form open', () => {
    assert.deepEqual(desktopBreakpointCrossing({ isDesktop: false, statusDialogForm: true }), {
      closeSideBarMobile: false,
      closeBackdrop: false,
    });
  });
});

describe('drawerFocusAction', () => {
  it('moves focus into the drawer when it opens', () => {
    assert.equal(drawerFocusAction({ wasOpen: false, isOpen: true }), 'focus-first');
  });

  it('returns focus to the opener when the drawer closes', () => {
    assert.equal(drawerFocusAction({ wasOpen: true, isOpen: false }), 'restore-opener');
  });

  it('leaves focus alone while the drawer stays closed', () => {
    assert.equal(drawerFocusAction({ wasOpen: false, isOpen: false }), 'none');
  });

  it('leaves focus alone while the drawer stays open', () => {
    assert.equal(drawerFocusAction({ wasOpen: true, isOpen: true }), 'none');
  });
});

describe('shouldCloseDrawerOnKeyDown', () => {
  it('closes the open drawer on Escape', () => {
    assert.equal(
      shouldCloseDrawerOnKeyDown({ key: 'Escape', isOpen: true, defaultPrevented: false }),
      true,
    );
  });

  it('ignores Escape when the drawer is closed, as on the xl sidebar', () => {
    assert.equal(
      shouldCloseDrawerOnKeyDown({ key: 'Escape', isOpen: false, defaultPrevented: false }),
      false,
    );
  });

  it('ignores Escape that something inside the drawer already handled', () => {
    assert.equal(
      shouldCloseDrawerOnKeyDown({ key: 'Escape', isOpen: true, defaultPrevented: true }),
      false,
    );
  });

  it('ignores other keys', () => {
    assert.equal(
      shouldCloseDrawerOnKeyDown({ key: 'Enter', isOpen: true, defaultPrevented: false }),
      false,
    );
  });
});
