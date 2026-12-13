import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { photoSpotLoadFromData, photoSpotLoadFromError } from '../../src/utils/photoSpotLoad.ts';
import { parseApiResponse } from '../../src/lib/apiResponse.ts';

class FakeApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

const photoSpot = {
  id: 3,
  title: 'Sunset Point',
  description: 'Spot senja',
  full_description: 'Spot senja di ujung pantai',
  image: 'photo-spots/a.jpg',
  category: 'Pantai',
  bestHour: '16.00 - 18.30 WIB',
  location: 'Temajuk',
  location_map: null,
  tips: ['Bawa tripod'],
  nearestAttraction: ['Pantai Camar Bulan'],
  slug: 'sunset-point',
  photo_spot_galleries: [{ id: 1, image: 'photo-spots/g.jpg', photo_spot_id: 3 }],
};

describe('photoSpotLoadFromError', () => {
  it('treats an ApiError 404 as not found', () => {
    assert.deepEqual(photoSpotLoadFromError(new FakeApiError(404)), { status: 'not-found' });
  });

  it('treats a 404 ApiError from the response mapper as not found', async () => {
    const response = Response.json(
      { success: false, message: 'Spot foto tidak ditemukan.', data: null },
      { status: 404 },
    );
    const error = await parseApiResponse(response).then(
      () => assert.fail('expected parseApiResponse to reject'),
      (rejection: unknown) => rejection,
    );

    assert.deepEqual(photoSpotLoadFromError(error), { status: 'not-found' });
  });

  for (const status of [500, 502, 429, 401, 403]) {
    it(`treats an ApiError ${status} as a failed load`, () => {
      assert.deepEqual(photoSpotLoadFromError(new FakeApiError(status)), { status: 'failed' });
    });
  }

  it('treats a network TypeError as a failed load', () => {
    assert.deepEqual(photoSpotLoadFromError(new TypeError('Failed to fetch')), {
      status: 'failed',
    });
  });

  it('does not treat a non-ApiError carrying status 404 as not found', () => {
    const error = Object.assign(new Error('boom'), { status: 404 });
    assert.deepEqual(photoSpotLoadFromError(error), { status: 'failed' });
  });

  it('treats a non-error rejection as a failed load', () => {
    assert.deepEqual(photoSpotLoadFromError('nope'), { status: 'failed' });
  });
});

describe('photoSpotLoadFromData', () => {
  it('returns a well-formed photo spot unchanged', () => {
    assert.deepEqual(photoSpotLoadFromData(photoSpot), { status: 'loaded', photoSpot });
  });

  for (const [label, data] of [
    ['an empty array', []],
    ['an index-style array', [photoSpot]],
    ['null', null],
    ['undefined', undefined],
    ['a string', 'sunset-point'],
    ['a number', 42],
  ] as const) {
    it(`treats ${label} as a failed load`, () => {
      assert.deepEqual(photoSpotLoadFromData(data), { status: 'failed' });
    });
  }

  it('replaces missing or non-array list fields with empty arrays', () => {
    const rest: Partial<typeof photoSpot> = { ...photoSpot };
    delete rest.photo_spot_galleries;
    delete rest.tips;
    const malformed = { ...rest, nearestAttraction: 'Pantai Camar Bulan', tips: null };

    assert.deepEqual(photoSpotLoadFromData(malformed), {
      status: 'loaded',
      photoSpot: { ...rest, photo_spot_galleries: [], tips: [], nearestAttraction: [] },
    });
  });
});
