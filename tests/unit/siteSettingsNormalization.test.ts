import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeSiteSettings } from '../../src/services/siteSettingsNormalization.ts';

describe('normalizeSiteSettings', () => {
  it('returns an empty object for arrays, null, and primitive values', () => {
    for (const value of [[], null, undefined, 'invalid', 1, false]) {
      assert.deepEqual(normalizeSiteSettings(value), {});
    }
  });

  it('returns an empty object for a class instance', () => {
    assert.deepEqual(normalizeSiteSettings(new Date(0)), {});
  });

  it('preserves a settings object and its nested features list', () => {
    const settings = { 'home.features': [{ title: 'Pantai' }] };

    assert.equal(normalizeSiteSettings(settings), settings);
  });
});
