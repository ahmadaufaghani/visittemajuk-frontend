import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { appendArrayField, editableListRows } from '../../src/utils/formListFields.ts';

describe('editableListRows', () => {
  it('keeps saved entries in order', () => {
    assert.deepEqual(editableListRows(['Bawa tripod', 'Datang sebelum senja']), [
      'Bawa tripod',
      'Datang sebelum senja',
    ]);
  });

  it('starts with one blank row when nothing is saved', () => {
    assert.deepEqual(editableListRows([]), ['']);
    assert.deepEqual(editableListRows(null), ['']);
    assert.deepEqual(editableListRows(undefined), ['']);
  });
});

describe('appendArrayField', () => {
  it('sends trimmed entries as indexed keys in display order', () => {
    const body = new FormData();
    appendArrayField(body, 'tips', ['  Pakai filter ND ', 'Bawa lensa lebar']);

    assert.deepEqual([...body.entries()], [
      ['tips[0]', 'Pakai filter ND'],
      ['tips[1]', 'Bawa lensa lebar'],
    ]);
  });

  it('drops blank and whitespace-only rows without leaving index gaps', () => {
    const body = new FormData();
    appendArrayField(body, 'tips', ['', 'Bawa tripod', '   \t', 'Datang sebelum senja', ' ']);

    assert.deepEqual([...body.entries()], [
      ['tips[0]', 'Bawa tripod'],
      ['tips[1]', 'Datang sebelum senja'],
    ]);
  });

  it('sends no key at all when every row is blank', () => {
    const body = new FormData();
    appendArrayField(body, 'tips', ['', '  ']);

    assert.deepEqual([...body.keys()], []);
  });
});
