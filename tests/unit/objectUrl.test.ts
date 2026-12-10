import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { objectUrlForSource, splitAt } from '../../src/utils/objectUrl.ts';

describe('objectUrlForSource', () => {
  const fileA = { name: 'a.jpg' };
  const fileB = { name: 'b.jpg' };

  it('returns the URL created for the current source', () => {
    assert.equal(objectUrlForSource({ source: fileA, url: 'blob:a' }, fileA), 'blob:a');
  });

  it('returns null while the entry still belongs to the previous source', () => {
    assert.equal(objectUrlForSource({ source: fileA, url: 'blob:a' }, fileB), null);
  });

  it('returns null when there is no source', () => {
    assert.equal(objectUrlForSource({ source: fileA, url: 'blob:a' }, null), null);
    assert.equal(objectUrlForSource(null, null), null);
  });

  it('returns null before any URL has been created', () => {
    assert.equal(objectUrlForSource(null, fileA), null);
  });
});

describe('splitAt', () => {
  it('returns the removed item and the remaining items', () => {
    assert.deepEqual(splitAt(['a', 'b', 'c'], 1), { removed: 'b', rest: ['a', 'c'] });
  });

  it('leaves the list unchanged for an index outside it', () => {
    assert.deepEqual(splitAt(['a'], 3), { removed: undefined, rest: ['a'] });
    assert.deepEqual(splitAt(['a'], -1), { removed: undefined, rest: ['a'] });
  });

  it('does not mutate the input', () => {
    const items = ['a', 'b'];
    splitAt(items, 0);
    assert.deepEqual(items, ['a', 'b']);
  });
});
