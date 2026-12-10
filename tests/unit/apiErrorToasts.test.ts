import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { selectApiErrorToasts } from '../../src/utils/apiErrorToasts.ts';

const base = { message: 'Pesan backend.', errors: undefined, path: '/admin/destinations', hasActiveSession: true };

describe('selectApiErrorToasts for 401', () => {
  for (const path of ['/ulasan', '/', '/kuliner/3', '/administrasi']) {
    it(`shows the backend message without a session toast on ${path}`, () => {
      for (const hasActiveSession of [true, false]) {
        assert.deepEqual(selectApiErrorToasts({ ...base, status: 401, path, hasActiveSession }), [
          { message: 'Pesan backend.' },
        ]);
      }
    });
  }

  for (const path of ['/admin', '/admin/accommodations', '/admin/articles/edit/4']) {
    it(`reports an expired session on ${path} when no session is active`, () => {
      assert.deepEqual(selectApiErrorToasts({ ...base, status: 401, path, hasActiveSession: false }), [
        { message: 'Sesi Anda telah berakhir. Silakan login kembali.', id: 'admin-session-expired' },
      ]);
    });

    it(`reports a renewed session on ${path} when a session is still active`, () => {
      assert.deepEqual(selectApiErrorToasts({ ...base, status: 401, path, hasActiveSession: true }), [
        { message: 'Sesi login baru saja diperbarui. Silakan ulangi tindakan Anda.', id: 'admin-session-renewed' },
      ]);
    });
  }
});

describe('selectApiErrorToasts for 422', () => {
  it('shows one toast per field message', () => {
    const errors = { title: ['Judul wajib diisi.', 'Judul terlalu pendek.'], slug: ['Slug sudah dipakai.'] };

    assert.deepEqual(selectApiErrorToasts({ ...base, status: 422, errors }), [
      { message: 'Judul wajib diisi.' },
      { message: 'Judul terlalu pendek.' },
      { message: 'Slug sudah dipakai.' },
    ]);
  });

  it('accepts a single string per field', () => {
    assert.deepEqual(selectApiErrorToasts({ ...base, status: 422, errors: { title: 'Judul wajib diisi.' } }), [
      { message: 'Judul wajib diisi.' },
    ]);
  });

  it('skips blank and non-string entries', () => {
    const errors = { title: ['', '  ', 3, null, 'Judul wajib diisi.'], slug: { nested: 'x' } };

    assert.deepEqual(selectApiErrorToasts({ ...base, status: 422, errors }), [{ message: 'Judul wajib diisi.' }]);
  });

  for (const [label, errors] of [
    ['empty', {}],
    ['undefined', undefined],
    ['null', null],
    ['a string', 'tidak valid'],
    ['an array', ['Judul wajib diisi.']],
    ['only blank or non-string', { title: ['', 3], slug: [] }],
  ] as const) {
    it(`falls back to the error message when errors is ${label}`, () => {
      assert.deepEqual(selectApiErrorToasts({ ...base, status: 422, errors }), [{ message: 'Pesan backend.' }]);
    });
  }
});

describe('selectApiErrorToasts for other statuses', () => {
  for (const status of [403, 404, 429, 500]) {
    it(`shows the error message for ${status}`, () => {
      assert.deepEqual(selectApiErrorToasts({ ...base, status }), [{ message: 'Pesan backend.' }]);
    });
  }

  it('shows a generic message with the status when the message is empty', () => {
    assert.deepEqual(selectApiErrorToasts({ ...base, status: 500, message: '' }), [
      { message: 'Terjadi kesalahan (500). Silakan coba lagi.' },
    ]);
  });
});
