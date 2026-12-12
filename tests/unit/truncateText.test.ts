import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { truncateText } from '../../src/utils/truncateText.ts';

describe('truncateText', () => {
  it('keeps text shorter than the limit whole, without an ellipsis', () => {
    const text = 'Senin - Jumat 08.00-17.00';
    assert.equal(text.length, 25);
    assert.equal(truncateText(text, 30), text);
  });

  it('keeps text exactly at the limit whole', () => {
    const text = 'a'.repeat(30);
    assert.equal(truncateText(text, 30), text);
  });

  it('cuts text one past the limit to the limit plus an ellipsis', () => {
    assert.equal(truncateText('a'.repeat(31), 30), `${'a'.repeat(30)}…`);
  });

  it('cuts 40 characters to the first 30 plus an ellipsis', () => {
    const text = 'Setiap hari 06.00-18.00, tutup tiap Rabu';
    assert.equal(text.length, 40);
    assert.equal(truncateText(text, 30), `${text.slice(0, 30)}…`);
  });

  it('counts an emoji as one character and never splits it', () => {
    const text = `${'a'.repeat(29)}😀😀`;
    assert.equal(truncateText(text, 30), `${'a'.repeat(29)}😀…`);
  });
});
