import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PHOTO_SPOT_FALLBACK_CATEGORIES,
  photoSpotCategoryOptions,
  photoSpotListCategories,
} from '../../src/utils/photoSpotCategoryOptions.ts';

const fallbacks = ['Pantai', 'Alam', 'Pegunungan', 'Landmark', 'Teluk'];

describe('photoSpotCategoryOptions', () => {
  it('keeps the five fallbacks in their original order when there is nothing else', () => {
    assert.deepEqual([...PHOTO_SPOT_FALLBACK_CATEGORIES], fallbacks);
    assert.deepEqual(photoSpotCategoryOptions([]), fallbacks);
  });

  it('appends API categories after the fallbacks, in API order', () => {
    assert.deepEqual(photoSpotCategoryOptions(['Monumen', 'Hutan']), [
      ...fallbacks,
      'Monumen',
      'Hutan',
    ]);
  });

  it('drops exact duplicates but keeps values that differ in case or spelling', () => {
    assert.deepEqual(photoSpotCategoryOptions(['Pantai', 'Hutan', 'Hutan', 'pantai', 'HUTAN']), [
      ...fallbacks,
      'Hutan',
      'pantai',
      'HUTAN',
    ]);
  });

  it('ignores empty and blank categories', () => {
    assert.deepEqual(photoSpotCategoryOptions(['', '   ', 'Hutan']), [...fallbacks, 'Hutan']);
    assert.deepEqual(photoSpotCategoryOptions([], ''), fallbacks);
  });

  it('adds the record category last when neither list has it', () => {
    assert.deepEqual(photoSpotCategoryOptions([], 'Hutan'), [...fallbacks, 'Hutan']);
    assert.deepEqual(photoSpotCategoryOptions(['Monumen'], 'Hutan'), [
      ...fallbacks,
      'Monumen',
      'Hutan',
    ]);
  });

  it('does not repeat a record category that a list already has', () => {
    assert.deepEqual(photoSpotCategoryOptions(['Hutan'], 'Hutan'), [...fallbacks, 'Hutan']);
    assert.deepEqual(photoSpotCategoryOptions([], 'Teluk'), fallbacks);
  });

  it('accepts several current values and skips the empty ones', () => {
    assert.deepEqual(photoSpotCategoryOptions([], 'Hutan', '', 'Monumen', 'Hutan'), [
      ...fallbacks,
      'Hutan',
      'Monumen',
    ]);
  });

  it('does not let a call leak its extras into the next call', () => {
    photoSpotCategoryOptions(['Monumen'], 'Hutan');
    assert.deepEqual(photoSpotCategoryOptions([]), fallbacks);
  });
});

describe('photoSpotListCategories', () => {
  it('reads meta.filters.categories from a list result', () => {
    assert.deepEqual(
      photoSpotListCategories({ meta: { filters: { categories: ['Hutan', 'Monumen'] } } }),
      ['Hutan', 'Monumen']
    );
  });

  it('keeps only string entries', () => {
    assert.deepEqual(
      photoSpotListCategories({ meta: { filters: { categories: ['Hutan', 3, null, 'Monumen'] } } }),
      ['Hutan', 'Monumen']
    );
  });

  it('returns an empty list when the metadata is missing or malformed', () => {
    assert.deepEqual(photoSpotListCategories(undefined), []);
    assert.deepEqual(photoSpotListCategories({}), []);
    assert.deepEqual(photoSpotListCategories({ meta: null }), []);
    assert.deepEqual(photoSpotListCategories({ meta: { filters: {} } }), []);
    assert.deepEqual(photoSpotListCategories({ meta: { filters: { categories: 'Hutan' } } }), []);
  });
});
