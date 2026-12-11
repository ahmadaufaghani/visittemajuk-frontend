import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  desktopBreakpointCrossing,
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

describe('sidebarDrawerClass', () => {
  it('slides the drawer into view with its shadow when the mobile sidebar is open', () => {
    assert.equal(
      sidebarDrawerClass({ status: true, statusSideBarMobile: true }),
      'translate-x-0 shadow-lg',
    );
  });

  it('keeps the drawer off-screen when no overlay is shown', () => {
    assert.equal(sidebarDrawerClass({ status: false, statusSideBarMobile: false }), '-translate-x-full');
  });

  it('keeps the drawer off-screen while the overlay belongs to a dialog form', () => {
    assert.equal(sidebarDrawerClass({ status: true, statusSideBarMobile: false }), '-translate-x-full');
  });

  it('ignores a stale sidebar flag once the overlay is closed', () => {
    assert.equal(sidebarDrawerClass({ status: false, statusSideBarMobile: true }), '-translate-x-full');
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
