import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageAfterItemDeletion, settleSearch } from '../../src/utils/adminListSearch.ts';

describe('settleSearch', () => {
  it('applies a new settled keyword and returns to page 1 at once', () => {
    assert.deepEqual(settleSearch({ search: '', page: 2 }, 'pan'), { search: 'pan', page: 1 });
  });

  it('trims the settled keyword', () => {
    assert.deepEqual(settleSearch({ search: '', page: 3 }, '  pan  '), { search: 'pan', page: 1 });
  });

  it('keeps the state, page included, when the trimmed keyword is already applied', () => {
    const state = { search: 'pan', page: 2 };
    assert.equal(settleSearch(state, 'pan '), state);
  });

  it('clears the keyword when the settled draft is blank', () => {
    assert.deepEqual(settleSearch({ search: 'pan', page: 2 }, '   '), { search: '', page: 1 });
  });
});

describe('pageAfterItemDeletion', () => {
  it('moves back one page when deleting the last visible item on a page after 1', () => {
    assert.equal(pageAfterItemDeletion(1, 2), 1);
  });

  it('stays on the same page when more than one item is visible on a page after 1', () => {
    assert.equal(pageAfterItemDeletion(2, 2), 2);
  });

  it('stays on page 1 when deleting the last visible item on page 1', () => {
    assert.equal(pageAfterItemDeletion(1, 1), 1);
  });

  it('moves back one page when the visible list is already empty on a page after 1', () => {
    assert.equal(pageAfterItemDeletion(0, 2), 1);
  });
});
