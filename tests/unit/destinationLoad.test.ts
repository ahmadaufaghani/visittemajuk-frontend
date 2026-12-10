import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  destinationLoadFromError,
  destinationLoadFromData,
} from '../../src/utils/destinationLoad.ts';
import { parseApiResponse } from '../../src/lib/apiResponse.ts';

class FakeApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

const destination = {
  id: 'pantai-temajuk',
  title: 'Pantai Temajuk',
  description: 'Pantai',
  fullDescription: 'Pantai panjang',
  image: 'destinations/a.jpg',
  category: 'Pantai',
  price: 'Gratis',
  location: 'Temajuk',
  locationMap: null,
  openHours: '24 jam',
  facilities: ['Parkir'],
  activities: ['Berenang'],
  tips: ['Bawa air'],
  galleries: [{ id: 1, image: 'destinations/g.jpg', sort_order: 0 }],
};

describe('destinationLoadFromError', () => {
  it('treats an ApiError 404 as not found', () => {
    assert.deepEqual(destinationLoadFromError(new FakeApiError(404)), { status: 'not-found' });
  });

  it('treats a 404 ApiError from the response mapper as not found', async () => {
    const response = Response.json(
      { success: false, message: 'Destinasi tidak ditemukan.', data: null },
      { status: 404 },
    );
    const error = await parseApiResponse(response).then(
      () => assert.fail('expected parseApiResponse to reject'),
      (rejection: unknown) => rejection,
    );

    assert.deepEqual(destinationLoadFromError(error), { status: 'not-found' });
  });

  it('treats an HTML 502 ApiError from the response mapper as a failed load', async () => {
    const error = await parseApiResponse(new Response('<html></html>', { status: 502 })).then(
      () => assert.fail('expected parseApiResponse to reject'),
      (rejection: unknown) => rejection,
    );

    assert.deepEqual(destinationLoadFromError(error), { status: 'failed' });
  });

  for (const status of [500, 429, 503, 401]) {
    it(`treats an ApiError ${status} as a failed load`, () => {
      assert.deepEqual(destinationLoadFromError(new FakeApiError(status)), { status: 'failed' });
    });
  }

  it('treats a network TypeError as a failed load', () => {
    assert.deepEqual(destinationLoadFromError(new TypeError('Failed to fetch')), { status: 'failed' });
  });

  it('treats a JSON SyntaxError as a failed load', () => {
    assert.deepEqual(destinationLoadFromError(new SyntaxError('Unexpected token <')), {
      status: 'failed',
    });
  });

  it('does not treat a non-ApiError carrying status 404 as not found', () => {
    const error = Object.assign(new Error('boom'), { status: 404 });
    assert.deepEqual(destinationLoadFromError(error), { status: 'failed' });
  });

  it('treats a non-error rejection as a failed load', () => {
    assert.deepEqual(destinationLoadFromError('nope'), { status: 'failed' });
  });
});

describe('destinationLoadFromData', () => {
  it('returns a well-formed destination unchanged', () => {
    assert.deepEqual(destinationLoadFromData(destination), { status: 'loaded', destination });
  });

  for (const [label, data] of [
    ['an array', []],
    ['a non-empty array', [destination]],
    ['null', null],
    ['undefined', undefined],
    ['a string', 'pantai-temajuk'],
    ['a number', 42],
  ] as const) {
    it(`treats ${label} as a failed load`, () => {
      assert.deepEqual(destinationLoadFromData(data), { status: 'failed' });
    });
  }

  it('replaces missing or non-array list fields with empty arrays', () => {
    const rest: Partial<typeof destination> = { ...destination };
    delete rest.galleries;
    delete rest.facilities;
    delete rest.activities;
    delete rest.tips;
    const malformed = { ...rest, activities: 'Berenang', tips: null };

    assert.deepEqual(destinationLoadFromData(malformed), {
      status: 'loaded',
      destination: { ...rest, galleries: [], facilities: [], activities: [], tips: [] },
    });
  });
});
