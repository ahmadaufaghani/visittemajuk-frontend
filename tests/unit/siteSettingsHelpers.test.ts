import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getNextSettingsTab } from '../../src/utils/siteSettingsHelpers.ts';

describe('getNextSettingsTab', () => {
  it('moves forward and wraps on ArrowRight', () => {
    assert.equal(getNextSettingsTab('home', 'ArrowRight'), 'footer');
    assert.equal(getNextSettingsTab('footer', 'ArrowRight'), 'home');
  });

  it('moves backward and wraps on ArrowLeft', () => {
    assert.equal(getNextSettingsTab('footer', 'ArrowLeft'), 'home');
    assert.equal(getNextSettingsTab('home', 'ArrowLeft'), 'footer');
  });

  it('jumps to the first tab on Home and the last tab on End', () => {
    assert.equal(getNextSettingsTab('home', 'Home'), 'home');
    assert.equal(getNextSettingsTab('footer', 'Home'), 'home');
    assert.equal(getNextSettingsTab('home', 'End'), 'footer');
    assert.equal(getNextSettingsTab('footer', 'End'), 'footer');
  });

  it('returns null for keys that do not navigate tabs', () => {
    for (const key of ['Enter', ' ', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'a']) {
      assert.equal(getNextSettingsTab('home', key), null);
      assert.equal(getNextSettingsTab('footer', key), null);
    }
  });
});
