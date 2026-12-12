import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  accommodationFieldErrors,
  additionalInformationDescription,
  additionalInformationFieldErrors,
  fieldErrorLists,
  isUnsupportedChoice,
  photoSpotFieldErrors,
  transportationFieldErrors,
} from '../../src/utils/contentFieldLimits.ts';

// The limits mirror the backend's tests/Feature/ContentFieldLimitsTest.php.
const text = (length: number) => 'é' + 'a'.repeat(length - 1);

const validPhotoSpot = {
  description: 'Spot senja.',
  full_description: 'Spot senja di Temajuk.',
  location: 'Desa Temajuk',
};

describe('photoSpotFieldErrors', () => {
  it('accepts every field at its limit', () => {
    assert.deepEqual(
      photoSpotFieldErrors({ description: text(255), full_description: text(896), location: text(255) }),
      {}
    );
  });

  it('flags each field one character over its limit', () => {
    const errors = photoSpotFieldErrors({
      description: text(256),
      full_description: text(897),
      location: text(256),
    });

    assert.deepEqual(Object.keys(errors).sort(), ['description', 'full_description', 'location']);
    assert.match(errors.description ?? '', /255 karakter/);
    assert.match(errors.full_description ?? '', /896 karakter/);
    assert.match(errors.location ?? '', /255 karakter/);
  });

  it('counts characters, not UTF-16 units', () => {
    assert.deepEqual(photoSpotFieldErrors({ ...validPhotoSpot, description: '😀'.repeat(255) }), {});
    assert.ok(photoSpotFieldErrors({ ...validPhotoSpot, description: '😀'.repeat(256) }).description);
  });

  it('ignores surrounding whitespace, which the form trims before sending', () => {
    assert.deepEqual(photoSpotFieldErrors({ ...validPhotoSpot, location: `  ${text(255)}\n` }), {});
  });

  it('counts each line break as two characters, as multipart sends it', () => {
    // 889 characters in the textarea, 898 after the browser turns each LF into CRLF.
    const tenLines = Array.from({ length: 10 }, () => 'a'.repeat(88)).join('\n');
    assert.equal(tenLines.length, 889);

    assert.ok(photoSpotFieldErrors({ ...validPhotoSpot, full_description: tenLines }).full_description);
    assert.deepEqual(
      photoSpotFieldErrors({ ...validPhotoSpot, full_description: 'a'.repeat(893) + '\nb' }),
      {}
    );
    assert.ok(
      photoSpotFieldErrors({ ...validPhotoSpot, full_description: 'a'.repeat(893) + '\nbc' }).full_description
    );
    assert.deepEqual(photoSpotFieldErrors({ ...validPhotoSpot, location: 'a'.repeat(252) + '\r\nb' }), {});
  });
});

describe('additionalInformationDescription', () => {
  it('sends the paragraph as typed', () => {
    assert.equal(additionalInformationDescription('paragraph', 'Bawa uang tunai.', ['x']), 'Bawa uang tunai.');
  });

  it('joins list rows with newlines', () => {
    assert.equal(additionalInformationDescription('list', 'ignored', ['Satu', 'Dua']), 'Satu\nDua');
  });
});

describe('additionalInformationFieldErrors', () => {
  it('accepts both types', () => {
    assert.deepEqual(additionalInformationFieldErrors({ type: 'paragraph', description: 'Isi' }), {});
    assert.deepEqual(additionalInformationFieldErrors({ type: 'list', description: 'Isi' }), {});
  });

  it('rejects any other type, including other capitalization', () => {
    for (const type of ['Paragraph', 'LIST', 'paragraf', 'table', text(256)]) {
      assert.ok(additionalInformationFieldErrors({ type, description: 'Isi' }).type, type);
    }
  });

  it('accepts a 512-character paragraph and rejects 513', () => {
    assert.deepEqual(additionalInformationFieldErrors({ type: 'paragraph', description: text(512) }), {});
    assert.match(
      additionalInformationFieldErrors({ type: 'paragraph', description: text(513) }).description ?? '',
      /512 karakter/
    );
  });

  it('counts every newline of a joined list once, as JSON sends it', () => {
    const rows = (lengths: number[]) => lengths.map((length) => 'a'.repeat(length));
    const atLimit = additionalInformationDescription('list', '', rows([100, 100, 100, 100, 100, 7]));
    const overLimit = additionalInformationDescription('list', '', rows([100, 100, 100, 100, 100, 8]));
    assert.equal(atLimit.length, 512);

    assert.deepEqual(additionalInformationFieldErrors({ type: 'list', description: atLimit }), {});
    assert.ok(additionalInformationFieldErrors({ type: 'list', description: overLimit }).description);
  });

  it('accepts the seeded descriptions that exceed 255 characters', () => {
    const weather =
      'Temajuk memiliki iklim tropis dengan suhu rata-rata 26-32°C sepanjang tahun. Musim kemarau terbaik untuk berkunjung adalah April hingga Oktober. Musim hujan dari November hingga Maret membawa hujan deras dan angin kencang. Selalu bawa jas hujan dan sunblock.';
    const etiquette =
      'Masyarakat Temajuk mayoritas beragama Islam dengan budaya Melayu yang santun. Hormati adat istiadat setempat, berpakaian sopan terutama saat mengunjungi tempat ibadah, dan minta izin sebelum memotret warga lokal. Gunakan tangan kanan saat memberi atau menerima sesuatu.';

    assert.deepEqual(additionalInformationFieldErrors({ type: 'paragraph', description: weather }), {});
    assert.deepEqual(additionalInformationFieldErrors({ type: 'paragraph', description: etiquette }), {});
  });
});

const validAccommodation = { minPrice: '100000', maxPrice: '250000', siteUrl: '' };

describe('accommodationFieldErrors', () => {
  it('accepts the price pairs the API accepts', () => {
    const pairs: [string, string][] = [
      ['0', '0'],
      ['0', '1'],
      ['150000', '150000'],
      ['0', '4294967295'],
      ['4294967295', '4294967295'],
      [' 100 ', ' 200 '],
    ];

    for (const [minPrice, maxPrice] of pairs) {
      assert.deepEqual(accommodationFieldErrors({ ...validAccommodation, minPrice, maxPrice }), {}, `${minPrice}-${maxPrice}`);
    }
  });

  it('flags the price that the API rejects', () => {
    const cases: [string, string, string[]][] = [
      ['4294967296', '4294967296', ['maxPrice', 'minPrice']],
      ['0', '4294967296', ['maxPrice']],
      ['0', '99999999999999999999', ['maxPrice']],
      ['-1', '100', ['minPrice']],
      ['0', '-1', ['maxPrice']],
      ['0.5', '100', ['minPrice']],
      ['0', '1.5', ['maxPrice']],
      ['100.0', '200', ['minPrice']],
      ['0', '1e3', ['maxPrice']],
      ['05', '100', ['minPrice']],
      ['', '100', ['minPrice']],
      ['100', '', ['maxPrice']],
      ['  ', '100', ['minPrice']],
      ['200000', '100000', ['maxPrice']],
      ['1', '0', ['maxPrice']],
    ];

    for (const [minPrice, maxPrice, fields] of cases) {
      const errors = accommodationFieldErrors({ ...validAccommodation, minPrice, maxPrice });
      assert.deepEqual(Object.keys(errors).sort(), fields, `${minPrice}-${maxPrice}`);
    }
  });

  it('tells an empty price apart from zero', () => {
    assert.match(accommodationFieldErrors({ ...validAccommodation, minPrice: '' }).minPrice ?? '', /wajib/);
    assert.deepEqual(accommodationFieldErrors({ ...validAccommodation, minPrice: '0' }), {});
  });

  it('explains a reversed range on the maximum price', () => {
    assert.match(
      accommodationFieldErrors({ ...validAccommodation, minPrice: '2', maxPrice: '1' }).maxPrice ?? '',
      /lebih kecil dari harga minimum/
    );
  });

  it('accepts an empty site URL and one of 255 characters, and rejects 256', () => {
    const url = (length: number) => 'https://example.com/' + 'a'.repeat(length - 'https://example.com/'.length);

    assert.deepEqual(accommodationFieldErrors({ ...validAccommodation, siteUrl: '  ' }), {});
    assert.deepEqual(accommodationFieldErrors({ ...validAccommodation, siteUrl: url(255) }), {});
    assert.match(accommodationFieldErrors({ ...validAccommodation, siteUrl: url(256) }).siteUrl ?? '', /255 karakter/);
  });
});

describe('transportationFieldErrors', () => {
  it('accepts a 255-character title and every difficulty', () => {
    for (const difficulty of ['Mudah', 'Sedang', 'Sulit']) {
      assert.deepEqual(transportationFieldErrors({ title: text(255), difficulty }), {});
    }
  });

  it('rejects a 256-character title', () => {
    assert.match(transportationFieldErrors({ title: text(256), difficulty: 'Mudah' }).title ?? '', /255 karakter/);
  });

  it('rejects any other difficulty, including other capitalization', () => {
    for (const difficulty of ['mudah', 'SULIT', 'Sangat Sulit', 'Easy', text(256)]) {
      assert.ok(transportationFieldErrors({ title: 'Bus', difficulty }).difficulty, difficulty);
    }
  });
});

describe('isUnsupportedChoice', () => {
  it('marks a stored value that the select does not offer', () => {
    assert.equal(isUnsupportedChoice('Sangat Sulit', ['Mudah', 'Sedang', 'Sulit']), true);
    assert.equal(isUnsupportedChoice('Sulit', ['Mudah', 'Sedang', 'Sulit']), false);
    assert.equal(isUnsupportedChoice('', ['Mudah', 'Sedang', 'Sulit']), false);
  });
});

describe('fieldErrorLists', () => {
  it('wraps each message in a list, like API validation errors', () => {
    assert.deepEqual(fieldErrorLists({ title: 'Terlalu panjang.' }), { title: ['Terlalu panjang.'] });
  });
});
