import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  galleryLeftFormFailureMessage,
  galleryUploadErrorMessage,
  saveRecordWithGallery,
  uploadGallerySlots,
  type GallerySlot,
  type GalleryUploadResult,
} from '../../src/utils/gallerySlots.ts';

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

describe('galleryLeftFormFailureMessage', () => {
  it('names the module, the title at submit, and the failed count out of the filled slots', () => {
    assert.equal(
      galleryLeftFormFailureMessage('Spot foto', 'Mangrove', {
        uploaded: [{ id: 1, gallery: {} }],
        failed: [{ id: 2, message: 'x' }],
      }),
      'Spot foto ‘Mangrove’ tersimpan, tetapi 1 dari 2 gambar galeri gagal diunggah. Buka kembali form untuk mengunggah ulang.',
    );
    assert.equal(
      galleryLeftFormFailureMessage('Akomodasi', 'Resort Bintang Laut', {
        uploaded: [],
        failed: [
          { id: 1, message: 'x' },
          { id: 2, message: 'y' },
        ],
      }),
      'Akomodasi ‘Resort Bintang Laut’ tersimpan, tetapi 2 dari 2 gambar galeri gagal diunggah. Buka kembali form untuk mengunggah ulang.',
    );
  });

  it('returns null when no upload failed', () => {
    assert.equal(
      galleryLeftFormFailureMessage('Spot foto', 'Mangrove', { uploaded: [{ id: 1, gallery: {} }], failed: [] }),
      null,
    );
    assert.equal(galleryLeftFormFailureMessage('Spot foto', 'Mangrove', { uploaded: [], failed: [] }), null);
  });
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Lets every pending promise callback run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Drives saveRecordWithGallery with requests the test settles by hand, and records every
 * callback, so each test can switch the form away at any point of the save.
 */
function startSave(slots: GallerySlot[], moduleLabel = 'Spot foto', title = 'Mangrove') {
  let current = true;
  const events: string[] = [];
  const notices: string[] = [];
  const finished: GalleryUploadResult<string>[] = [];
  const main = deferred<{ id: number }>();
  const uploads = new Map<string, Deferred<string>>();

  const done = saveRecordWithGallery({
    slots,
    moduleLabel,
    title,
    isCurrent: () => current,
    saveRecord: () => {
      events.push('save');
      return main.promise;
    },
    uploadFile: (record, file) => {
      events.push(`upload ${file.name} to ${record.id}`);
      const request = deferred<string>();
      uploads.set(file.name, request);
      return request.promise;
    },
    describeError: (error) => `gagal: ${(error as Error).message}`,
    onRecordSaved: (record) => events.push(`saved ${record.id}`),
    onUploadsFinished: (record, result) => {
      events.push(`finished ${record.id}`);
      finished.push(result);
    },
    notifyLeftForm: (message) => notices.push(message),
  });

  return {
    done,
    events,
    notices,
    finished,
    main,
    upload: (name: string) => {
      const request = uploads.get(name);
      assert.ok(request, `no upload started for ${name}`);
      return request;
    },
    leave: () => {
      current = false;
    },
  };
}

const threeSlots = (): GallerySlot[] => [
  { id: 1, file: file('ok.jpg') },
  { id: 2, file: file('bad.jpg') },
  { id: 3, file: null },
];

describe('saveRecordWithGallery', () => {
  it('on the form that is still open, reports the record and the upload result and shows no notice', async () => {
    const save = startSave(threeSlots());
    save.main.resolve({ id: 7 });
    await flush();
    save.upload('ok.jpg').resolve('g-ok');
    await flush();
    save.upload('bad.jpg').reject(new Error('422'));
    await save.done;

    assert.deepEqual(save.events, [
      'save',
      'saved 7',
      'upload ok.jpg to 7',
      'upload bad.jpg to 7',
      'finished 7',
    ]);
    assert.deepEqual(save.finished, [
      { uploaded: [{ id: 1, gallery: 'g-ok' }], failed: [{ id: 2, message: 'gagal: 422' }] },
    ]);
    assert.deepEqual(save.notices, []);
  });

  it('keeps uploading to the created record after the form is left during the main save', async () => {
    const save = startSave(threeSlots());
    await flush();
    save.leave();
    save.main.resolve({ id: 42 });
    await flush();
    save.upload('ok.jpg').resolve('g-ok');
    await flush();
    save.upload('bad.jpg').reject(new Error('Failed to fetch'));
    await save.done;

    assert.deepEqual(save.events, ['save', 'upload ok.jpg to 42', 'upload bad.jpg to 42']);
    assert.deepEqual(save.finished, []);
    assert.deepEqual(save.notices, [
      'Spot foto \u2018Mangrove\u2019 tersimpan, tetapi 1 dari 2 gambar galeri gagal diunggah. Buka kembali form untuk mengunggah ulang.',
    ]);
  });

  it('shows one notice only after the last filled slot settles when the form is left during the uploads', async () => {
    const save = startSave(
      [
        { id: 1, file: file('bad.jpg') },
        { id: 2, file: null },
        { id: 3, file: file('ok.jpg') },
      ],
      'Akomodasi',
      'Resort Bintang Laut',
    );
    save.main.resolve({ id: 5 });
    await flush();
    save.leave();
    save.upload('bad.jpg').reject(new Error('422'));
    await flush();
    assert.deepEqual(save.notices, []);

    save.upload('ok.jpg').resolve('g-ok');
    await save.done;

    assert.deepEqual(save.events, ['save', 'saved 5', 'upload bad.jpg to 5', 'upload ok.jpg to 5']);
    assert.deepEqual(save.finished, []);
    assert.deepEqual(save.notices, [
      'Akomodasi \u2018Resort Bintang Laut\u2019 tersimpan, tetapi 1 dari 2 gambar galeri gagal diunggah. Buka kembali form untuk mengunggah ulang.',
    ]);
  });

  it('shows no late notice when every upload succeeds after the form is left', async () => {
    const save = startSave([
      { id: 1, file: file('a.jpg') },
      { id: 2, file: file('b.jpg') },
    ]);
    save.leave();
    save.main.resolve({ id: 1 });
    await flush();
    save.upload('a.jpg').resolve('g-a');
    await flush();
    save.upload('b.jpg').resolve('g-b');
    await save.done;

    assert.deepEqual(save.notices, []);
    assert.deepEqual(save.finished, []);
  });

  it('shows no late notice and sends no upload when the left form had no file', async () => {
    const save = startSave([{ id: 1, file: null }]);
    save.leave();
    save.main.resolve({ id: 1 });
    await save.done;

    assert.deepEqual(save.events, ['save']);
    assert.deepEqual(save.notices, []);
  });

  it('rethrows a failed main save without uploading or announcing a saved record', async () => {
    const save = startSave(threeSlots());
    save.leave();
    save.main.reject(new Error('main failed'));

    await assert.rejects(save.done, /main failed/);
    assert.deepEqual(save.events, ['save']);
    assert.deepEqual(save.notices, []);
    assert.deepEqual(save.finished, []);
  });
});
