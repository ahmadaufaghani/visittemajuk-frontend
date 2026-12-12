import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { destinationReviewsPath } from '../../src/utils/destinationLinks.ts';

describe('destinationReviewsPath', () => {
  it('filters the reviews page by the destination slug', () => {
    assert.equal(destinationReviewsPath('pantai-temajuk'), '/ulasan?destination=pantai-temajuk');
  });

  it('encodes characters a slug may carry into the query value', () => {
    assert.equal(
      destinationReviewsPath('a&b=c #d/é'),
      '/ulasan?destination=a%26b%3Dc%20%23d%2F%C3%A9',
    );
  });
});
