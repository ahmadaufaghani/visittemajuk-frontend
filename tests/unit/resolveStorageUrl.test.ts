import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FALLBACK_IMAGE, resolveStorageUrl } from '../../src/utils/resolveStorageUrl.ts';

const ABSOLUTE_URLS = [
  'https://cdn.example.com/a.jpg',
  'http://cdn.example.com/a.jpg',
  'HTTPS://cdn.example.com/a.jpg',
  '//cdn.example.com/a.jpg',
  'blob:http://localhost:5173/abc',
  'BLOB:http://localhost:5173/abc',
  'data:image/png;base64,iVBORw0KGgo=',
];

const ORIGINS = ['http://localhost:8000', ''];

for (const origin of ORIGINS) {
  describe(`resolveStorageUrl with origin "${origin}"`, () => {
    it('adds exactly one storage prefix to paths that already have one', () => {
      for (const path of ['/storage/destinations/a.jpg', 'storage/destinations/a.jpg']) {
        assert.equal(resolveStorageUrl(path, origin), `${origin}/storage/destinations/a.jpg`);
      }
    });

    it('prefixes plain relative paths with or without a leading slash', () => {
      for (const path of ['destinations/a.jpg', '/destinations/a.jpg']) {
        assert.equal(resolveStorageUrl(path, origin), `${origin}/storage/destinations/a.jpg`);
      }
    });

    it('keeps local frontend assets as they are', () => {
      for (const path of ['/images/teluk-atong.jpg', FALLBACK_IMAGE, '/assets/user-abc123.png']) {
        assert.equal(resolveStorageUrl(path, origin), path);
      }
    });

    it('keeps absolute, protocol-relative, blob and data urls as they are', () => {
      for (const path of ABSOLUTE_URLS) {
        assert.equal(resolveStorageUrl(path, origin), path);
      }
    });

    it('returns the fallback image for empty, blank and missing values', () => {
      for (const path of ['', '   ', null, undefined]) {
        assert.equal(resolveStorageUrl(path, origin), FALLBACK_IMAGE);
      }
    });

    it('trims surrounding whitespace before resolving', () => {
      assert.equal(
        resolveStorageUrl('  /storage/destinations/a.jpg \n', origin),
        `${origin}/storage/destinations/a.jpg`,
      );
      assert.equal(
        resolveStorageUrl('  https://cdn.example.com/a.jpg  ', origin),
        'https://cdn.example.com/a.jpg',
      );
      assert.equal(
        resolveStorageUrl(' /images/teluk-atong.jpg ', origin),
        '/images/teluk-atong.jpg',
      );
    });

    it('returns the fallback image for a File without creating an object url', (t) => {
      const createObjectURL = t.mock.method(URL, 'createObjectURL', () => 'blob:leaked');
      const file = new File(['x'], 'photo.png', { type: 'image/png' });

      assert.equal(resolveStorageUrl(file, origin), FALLBACK_IMAGE);
      assert.equal(createObjectURL.mock.callCount(), 0);
    });

    it('is idempotent for every supported input', () => {
      const inputs = [
        '/storage/destinations/a.jpg',
        'storage/destinations/a.jpg',
        'destinations/a.jpg',
        '/destinations/a.jpg',
        '/images/teluk-atong.jpg',
        FALLBACK_IMAGE,
        '/assets/user-abc123.png',
        ...ABSOLUTE_URLS,
        '',
        '   ',
        null,
        undefined,
        '  /storage/destinations/a.jpg \n',
      ];
      for (const path of inputs) {
        const once = resolveStorageUrl(path, origin);
        assert.equal(resolveStorageUrl(once, origin), once, `input: ${String(path)}`);
      }
    });
  });
}
