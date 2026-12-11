import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { galleryUploadErrorMessage, uploadGallerySlots } from '../../src/utils/gallerySlots.ts';

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

describe('uploadGallerySlots', () => {
  it('uploads filled slots one at a time in slot order and skips empty slots', async () => {
    const events: string[] = [];
    const upload = async (picked: File) => {
      events.push(`start ${picked.name}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      events.push(`end ${picked.name}`);
      return { image: picked.name };
    };

    const result = await uploadGallerySlots(
      [
        { id: 1, file: file('a.jpg') },
        { id: 2, file: null },
        { id: 3, file: file('c.jpg') },
      ],
      upload,
      () => 'gagal',
    );

    assert.deepEqual(events, ['start a.jpg', 'end a.jpg', 'start c.jpg', 'end c.jpg']);
    assert.deepEqual(result, {
      uploaded: [
        { id: 1, gallery: { image: 'a.jpg' } },
        { id: 3, gallery: { image: 'c.jpg' } },
      ],
      failed: [],
    });
  });

  it('keeps uploading after a failure and reports each failed slot with its message', async () => {
    const attempted: string[] = [];
    const upload = async (picked: File) => {
      attempted.push(picked.name);
      if (picked.name === 'b.jpg') {
        throw new TypeError('Failed to fetch');
      }
      return { image: picked.name };
    };

    const result = await uploadGallerySlots(
      [
        { id: 1, file: file('a.jpg') },
        { id: 2, file: file('b.jpg') },
        { id: 3, file: file('c.jpg') },
      ],
      upload,
      (error) => `pesan untuk ${(error as Error).message}`,
    );

    assert.deepEqual(attempted, ['a.jpg', 'b.jpg', 'c.jpg']);
    assert.deepEqual(result, {
      uploaded: [
        { id: 1, gallery: { image: 'a.jpg' } },
        { id: 3, gallery: { image: 'c.jpg' } },
      ],
      failed: [{ id: 2, message: 'pesan untuk Failed to fetch' }],
    });
  });
});

describe('galleryUploadErrorMessage', () => {
  it('prefers the first image validation message from a 422 response', () => {
    assert.equal(
      galleryUploadErrorMessage({
        message: 'Data yang dikirim tidak valid.',
        errors: { image: ['Gambar maksimal 1 MB.', 'Format harus JPG atau WebP.'] },
      }),
      'Gambar maksimal 1 MB.',
    );
  });

  it('falls back to the API error message when there is no image message', () => {
    assert.equal(
      galleryUploadErrorMessage({ message: 'Terjadi kesalahan pada server.', errors: { photo_spot_id: ['x'] } }),
      'Terjadi kesalahan pada server.',
    );
    assert.equal(galleryUploadErrorMessage({ message: 'Ditolak.' }), 'Ditolak.');
  });

  it('uses a generic message for errors that are not API errors, such as a network failure', () => {
    assert.equal(
      galleryUploadErrorMessage(null),
      'Gambar gagal diunggah. Periksa koneksi lalu coba lagi.',
    );
  });
});
