import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BANNER_FIELD_ORDER,
  REVIEWS_BANNER_FALLBACK,
  REVIEWS_BANNER_MENU,
  bannerFormErrors,
  buildBannerFormData,
  formatCssBackgroundUrl,
  isBannerFormDirty,
  isHashAnchorLink,
  resolveBannerDisplay,
  splitBannerValidationErrors,
} from '../../src/utils/bannerHelpers.ts';

describe('resolveBannerDisplay', () => {
  it('uses fallback title, subtitle, and null image when banner is null', () => {
    assert.deepEqual(resolveBannerDisplay(null, REVIEWS_BANNER_FALLBACK), {
      title: 'Ulasan Pengunjung',
      subtitle: 'Apa yang mereka katakan tentang pengalaman mereka di Temajuk',
      imagePath: null,
    });
  });

  it('uses trimmed API banner values when present and falls back on blank strings', () => {
    assert.deepEqual(
      resolveBannerDisplay(
        {
          id: 5,
          menu: REVIEWS_BANNER_MENU,
          title: '  Cerita Wisatawan  ',
          description: '   ',
          image: 'banners/ulasan.webp',
        },
        REVIEWS_BANNER_FALLBACK,
      ),
      {
        title: 'Cerita Wisatawan',
        subtitle: 'Apa yang mereka katakan tentang pengalaman mereka di Temajuk',
        imagePath: 'banners/ulasan.webp',
      },
    );
  });
});

describe('Banner display URL and anchor helpers', () => {
  it('detects hash anchor links separately from router paths', () => {
    assert.equal(isHashAnchorLink('#form-ulasan'), true);
    assert.equal(isHashAnchorLink('#'), false);
    assert.equal(isHashAnchorLink('/destinasi'), false);
    assert.equal(isHashAnchorLink('/ulasan#form-ulasan'), false);
  });

  it('quotes background URLs, escapes quotes and backslashes, and rejects newlines', () => {
    assert.equal(
      formatCssBackgroundUrl('/images/batu-nenek-aluwi.jpg'),
      'url("/images/batu-nenek-aluwi.jpg")',
    );
    assert.equal(
      formatCssBackgroundUrl('https://example.com/a"b\\c.jpg'),
      'url("https://example.com/a\\"b\\\\c.jpg")',
    );
    assert.equal(formatCssBackgroundUrl('   '), undefined);
    assert.equal(formatCssBackgroundUrl('https://example.com/a\nb.jpg'), undefined);
    assert.equal(formatCssBackgroundUrl('https://example.com/a\rb.jpg'), undefined);
  });
});

describe('isBannerFormDirty', () => {
  it('detects text or pending image changes against baseline', () => {
    const baseline = { title: 'Judul', description: 'Deskripsi' };
    assert.equal(
      isBannerFormDirty(baseline, { title: 'Judul', description: 'Deskripsi', imageFile: null }),
      false,
    );
    assert.equal(
      isBannerFormDirty(baseline, { title: 'Judul Baru', description: 'Deskripsi', imageFile: null }),
      true,
    );
    assert.equal(
      isBannerFormDirty(baseline, {
        title: 'Judul',
        description: 'Deskripsi',
        imageFile: { name: 'a.jpg', type: 'image/jpeg', size: 100 } as File,
      }),
      true,
    );
  });
});

describe('bannerFormErrors', () => {
  it('requires title, description, and image when creating a new banner', () => {
    const errors = bannerFormErrors({
      title: '   ',
      description: '',
      imageFile: null,
      hasExistingImage: false,
    });
    assert.equal(errors.title, 'Judul banner wajib diisi.');
    assert.equal(errors.description, 'Deskripsi banner wajib diisi.');
    assert.equal(errors.image, 'Gambar banner wajib diunggah.');
  });

  it('allows omitting image when updating an existing banner', () => {
    const errors = bannerFormErrors({
      title: 'Ulasan Pengunjung',
      description: 'Pengalaman nyata di Temajuk',
      imageFile: null,
      hasExistingImage: true,
    });
    assert.deepEqual(errors, {});
  });

  it('enforces the 255-character multipart limit on title and description', () => {
    const overTitle = 'a'.repeat(256);
    const overDescWithNewline = `${'b'.repeat(254)}\nc`;
    const errors = bannerFormErrors({
      title: overTitle,
      description: overDescWithNewline,
      imageFile: null,
      hasExistingImage: true,
    });
    assert.match(errors.title ?? '', /255 karakter/);
    assert.match(errors.description ?? '', /255 karakter/);
    assert.match(errors.description ?? '', /setiap baris baru dihitung 2/);
  });

  it('validates image file type and 1 MB size limit when a new file is selected', () => {
    const badType = bannerFormErrors({
      title: 'Judul',
      description: 'Deskripsi',
      imageFile: { type: 'image/png', size: 500 } as File,
      hasExistingImage: true,
    });
    assert.equal(badType.image, 'Format gambar harus JPG, JPEG, atau WebP.');

    const tooLarge = bannerFormErrors({
      title: 'Judul',
      description: 'Deskripsi',
      imageFile: { type: 'image/jpeg', size: 1024 * 1024 + 1 } as File,
      hasExistingImage: true,
    });
    assert.equal(tooLarge.image, 'Ukuran gambar maksimal 1 MB.');

    const valid = bannerFormErrors({
      title: 'Judul',
      description: 'Deskripsi',
      imageFile: { type: 'image/webp', size: 1024 * 1024 } as File,
      hasExistingImage: false,
    });
    assert.deepEqual(valid, {});
  });
});

describe('splitBannerValidationErrors', () => {
  it('maps known banner fields and keeps unknown keys in otherMessages', () => {
    const result = splitBannerValidationErrors({
      title: ['Judul wajib diisi.'],
      image: ['Gambar gagal diunggah. Ukuran file maksimal 1 MB.'],
      menu: ['Menu sudah digunakan.'],
    });
    assert.deepEqual(result.fieldErrors, {
      title: 'Judul wajib diisi.',
      image: 'Gambar gagal diunggah. Ukuran file maksimal 1 MB.',
    });
    assert.deepEqual(result.otherMessages, ['Menu sudah digunakan.']);
    assert.deepEqual(BANNER_FIELD_ORDER, ['title', 'image', 'description']);
  });

  it('handles null or malformed error payloads safely', () => {
    assert.deepEqual(splitBannerValidationErrors(undefined), {
      fieldErrors: {},
      otherMessages: [],
    });
    assert.deepEqual(splitBannerValidationErrors(['oops']), {
      fieldErrors: {},
      otherMessages: [],
    });
  });
});

describe('buildBannerFormData', () => {
  it('trims text fields, includes menu, and omits image when no File is provided', () => {
    const formData = buildBannerFormData({
      title: '  Ulasan  ',
      description: '  Cerita pengunjung  ',
      menu: REVIEWS_BANNER_MENU,
      image: null,
    });
    assert.equal(formData.get('title'), 'Ulasan');
    assert.equal(formData.get('description'), 'Cerita pengunjung');
    assert.equal(formData.get('menu'), 'ulasan');
    assert.equal(formData.has('image'), false);
  });

  it('appends image when a File instance is provided', () => {
    const file = new File(['abc'], 'banner.webp', { type: 'image/webp' });
    const formData = buildBannerFormData({
      title: 'Ulasan',
      description: 'Deskripsi',
      menu: REVIEWS_BANNER_MENU,
      image: file,
    });
    assert.equal(formData.get('image'), file);
  });
});
