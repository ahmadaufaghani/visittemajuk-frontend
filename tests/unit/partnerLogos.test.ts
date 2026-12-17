import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { PARTNER_LOGOS } from '../../src/data/partnerLogos.ts';

const PUBLIC_DIR = resolve(import.meta.dirname, '../../public');

describe('PARTNER_LOGOS', () => {
  it('lists the five ICCS partner institutions in the expected order', () => {
    assert.deepEqual(
      PARTNER_LOGOS.map((logo) => logo.id),
      ['telkom', 'icats', 'poltesa', 'upb', 'iccs'],
    );
  });

  it('provides accessible alt text, positive dimensions, and existing asset files for every logo', () => {
    for (const logo of PARTNER_LOGOS) {
      assert.ok(logo.alt.trim().length > 0, `missing alt for ${logo.id}`);
      assert.ok(logo.width > 0 && logo.height > 0, `invalid dimensions for ${logo.id}`);
      assert.ok(logo.src.startsWith('/images/partners/'), `unexpected src path for ${logo.id}`);

      const assetPath = resolve(PUBLIC_DIR, logo.src.slice(1));
      assert.equal(existsSync(assetPath), true, `missing asset file: ${assetPath}`);
    }
  });
});
