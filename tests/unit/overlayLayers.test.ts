import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sidebarLayerClass } from '../../src/utils/overlayLayers.ts';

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
