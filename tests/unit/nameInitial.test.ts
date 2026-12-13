import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nameInitial } from '../../src/utils/nameInitial.ts';

describe('nameInitial', () => {
  it('takes the first letter of a plain name', () => {
    assert.equal(nameInitial('Budi Santoso'), 'B');
  });

  it('skips leading whitespace', () => {
    assert.equal(nameInitial('   \tSiti'), 'S');
  });

  it('uppercases a lowercase first letter', () => {
    assert.equal(nameInitial('andi'), 'A');
  });

  it('keeps a leading emoji whole instead of half a surrogate pair', () => {
    assert.equal(nameInitial('😀 Rina'), '😀');
  });

  it('falls back to ? when the name is empty after trimming', () => {
    assert.equal(nameInitial('   '), '?');
    assert.equal(nameInitial(''), '?');
  });
});
