import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { settleSearch } from '../../src/utils/adminListSearch.ts';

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
