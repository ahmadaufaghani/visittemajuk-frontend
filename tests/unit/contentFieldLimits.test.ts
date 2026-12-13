import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  accommodationFieldErrors,
  accommodationFieldOrder,
  accommodationFormErrors,
  additionalInformationDescription,
  additionalInformationFieldErrors,
  fieldErrorLists,
  isUnsupportedChoice,
  photoSpotFieldErrors,
  reviewFieldErrors,
  reviewValidationErrors,
  roomTypePriceFromApi,
  shiftRowErrors,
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

const validRoomType = { name: 'Standard', description: 'Kamar standar', capacity: '2', price: '100000' };

const validForm = {
  title: 'Resort Batas',
  category: 'resort',
  contacs: '08123456789',
  location: 'Desa Temajuk',
  description: 'Resort tepi pantai.',
  fullDescription: 'Resort tepi pantai di Temajuk.',
  hasImage: true,
  minPrice: '100000',
  maxPrice: '250000',
  siteUrl: '',
  roomTypes: [validRoomType],
};

const roomErrors = (roomType: Partial<typeof validRoomType>) =>
  accommodationFormErrors({ ...validForm, roomTypes: [{ ...validRoomType, ...roomType }] });

describe('accommodationFormErrors', () => {
  it('accepts a complete form', () => {
    assert.deepEqual(accommodationFormErrors(validForm), {});
  });

  it('asks for every required field left empty or blank', () => {
    const errors = accommodationFormErrors({
      ...validForm,
      title: '',
      category: '',
      contacs: '  ',
      location: '',
      description: '\n',
      fullDescription: '',
      hasImage: false,
      minPrice: '',
      maxPrice: '',
    });

    assert.deepEqual(Object.keys(errors).sort(), [
      'category',
      'contacs',
      'description',
      'fullDescription',
      'image',
      'location',
      'maxPrice',
      'minPrice',
      'title',
    ]);
    for (const message of Object.values(errors)) assert.match(message ?? '', /wajib/);
  });

  it('keeps the price checks of accommodationFieldErrors', () => {
    assert.deepEqual(
      accommodationFormErrors({ ...validForm, minPrice: '-1', maxPrice: '1e3' }),
      accommodationFieldErrors({ minPrice: '-1', maxPrice: '1e3', siteUrl: '' })
    );
  });

  it('rejects a site URL that does not parse as an absolute URL', () => {
    for (const siteUrl of ['bukan url', 'example.com', '/halaman', 'mailto:a@b.com', 'javascript:alert(1)']) {
      assert.equal(
        accommodationFormErrors({ ...validForm, siteUrl }).siteUrl,
        'URL website harus berupa URL yang valid.',
        siteUrl
      );
    }
    assert.deepEqual(accommodationFormErrors({ ...validForm, siteUrl: ' https://example.com ' }), {});
  });

  it('reports the length of an over-long site URL before its format', () => {
    assert.match(
      accommodationFormErrors({ ...validForm, siteUrl: 'a'.repeat(256) }).siteUrl ?? '',
      /255 karakter/
    );
  });

  it('accepts the room type prices the API accepts', () => {
    for (const price of ['0', '250500', '4294967295', ' 650000 ']) {
      assert.deepEqual(roomErrors({ price }), {}, price);
    }
  });

  it('rejects the room type prices the API rejects', () => {
    for (const price of ['', '  ', '4294967296', '-1', '0.5', '1e3', '05', '650000.00']) {
      assert.deepEqual(Object.keys(roomErrors({ price })), ['roomTypes.0.price'], price);
    }
    assert.match(roomErrors({ price: '' })['roomTypes.0.price'] ?? '', /wajib/);
    assert.match(roomErrors({ price: '4294967296' })['roomTypes.0.price'] ?? '', /4\.294\.967\.295/);
  });

  it('accepts the capacities the API accepts', () => {
    for (const capacity of ['1', '2147483647']) {
      assert.deepEqual(roomErrors({ capacity }), {}, capacity);
    }
  });

  it('rejects the capacities the API rejects', () => {
    for (const capacity of ['', '0', '2147483648', '1.5']) {
      assert.deepEqual(Object.keys(roomErrors({ capacity })), ['roomTypes.0.capacity'], capacity);
    }
    assert.match(roomErrors({ capacity: '' })['roomTypes.0.capacity'] ?? '', /wajib/);
    assert.match(roomErrors({ capacity: '2147483648' })['roomTypes.0.capacity'] ?? '', /2\.147\.483\.647/);
  });

  it('asks for a room type name of at most 255 characters', () => {
    assert.match(roomErrors({ name: ' ' })['roomTypes.0.name'] ?? '', /wajib/);
    assert.deepEqual(roomErrors({ name: text(255) }), {});
    assert.match(roomErrors({ name: text(256) })['roomTypes.0.name'] ?? '', /255 karakter/);
  });

  it('asks for a room type description', () => {
    assert.deepEqual(Object.keys(roomErrors({ description: '' })), ['roomTypes.0.description']);
  });

  it('keys each room type message by its row', () => {
    const errors = accommodationFormErrors({
      ...validForm,
      roomTypes: [validRoomType, { ...validRoomType, price: '' }, { ...validRoomType, capacity: '0' }],
    });

    assert.deepEqual(Object.keys(errors).sort(), ['roomTypes.1.price', 'roomTypes.2.capacity']);
  });
});

describe('accommodationFieldOrder', () => {
  it('lists the fields in page order, with each room type row in turn', () => {
    assert.deepEqual(accommodationFieldOrder(2), [
      'title',
      'category',
      'minPrice',
      'maxPrice',
      'contacs',
      'siteUrl',
      'location',
      'location_map',
      'image',
      'description',
      'fullDescription',
      'roomTypes.0.name',
      'roomTypes.0.price',
      'roomTypes.0.capacity',
      'roomTypes.0.description',
      'roomTypes.1.name',
      'roomTypes.1.price',
      'roomTypes.1.capacity',
      'roomTypes.1.description',
    ]);
  });
});

describe('roomTypePriceFromApi', () => {
  it('drops zero cents from the price the API sends', () => {
    assert.equal(roomTypePriceFromApi('650000.00'), '650000');
    assert.equal(roomTypePriceFromApi('0.00'), '0');
  });

  it('keeps a price with cents as it is, so the form check flags it', () => {
    assert.equal(roomTypePriceFromApi('650000.50'), '650000.50');
    assert.match(roomErrors({ price: roomTypePriceFromApi('650000.50') })['roomTypes.0.price'] ?? '', /bilangan bulat/);
  });
});

describe('shiftRowErrors', () => {
  const errors = {
    title: 'Judul wajib diisi.',
    'roomTypes.0.price': 'a',
    'roomTypes.1.name': 'b',
    'roomTypes.2.capacity': 'c',
    'roomTypes.12.price': 'd',
  };

  it('drops the removed row and moves later rows up by one', () => {
    assert.deepEqual(shiftRowErrors(errors, 'roomTypes', 1), {
      title: 'Judul wajib diisi.',
      'roomTypes.0.price': 'a',
      'roomTypes.1.capacity': 'c',
      'roomTypes.11.price': 'd',
    });
  });

  it('leaves the rows above the removed one in place', () => {
    assert.deepEqual(shiftRowErrors({ 'roomTypes.0.price': 'a' }, 'roomTypes', 3), { 'roomTypes.0.price': 'a' });
  });
});

describe('reviewFieldErrors', () => {
  const validReview = { name: 'Rina', destination_slug: 'pantai-temajuk', rating: 5, text: 'Pantainya bersih.' };
  const review = (values: Partial<typeof validReview> & { rating?: number | undefined }) =>
    reviewFieldErrors({ ...validReview, ...values });

  it('accepts a complete review', () => {
    assert.deepEqual(review({}), {});
  });

  it('flags every empty field with its own message', () => {
    assert.deepEqual(reviewFieldErrors({ name: '', destination_slug: '', rating: undefined, text: '' }), {
      name: 'Nama wajib diisi.',
      destination_slug: 'Pilih destinasi.',
      rating: 'Pilih rating.',
      text: 'Ulasan wajib diisi.',
    });
  });

  it('flags a name or review that holds only spaces', () => {
    assert.deepEqual(review({ name: '   ', text: ' \n\t ' }), {
      name: 'Nama wajib diisi.',
      text: 'Ulasan wajib diisi.',
    });
  });

  it('flags a rating outside 1 to 5', () => {
    for (const rating of [0, 6, 2.5, Number.NaN]) {
      assert.equal(review({ rating }).rating, 'Pilih rating.');
    }
    for (const rating of [1, 5]) {
      assert.equal(review({ rating }).rating, undefined);
    }
  });

  it('accepts a 255 code point name and a 512 code point review', () => {
    assert.deepEqual(review({ name: text(255), text: text(512) }), {});
  });

  it('flags a 256 code point name and a 513 code point review', () => {
    assert.deepEqual(review({ name: text(256), text: text(513) }), {
      name: 'Nama tidak boleh lebih dari 255 karakter (saat ini 256).',
      text: 'Ulasan tidak boleh lebih dari 512 karakter (saat ini 513).',
    });
  });

  it('does not count leading and trailing spaces', () => {
    assert.deepEqual(review({ name: `  ${text(255)}  `, text: `\n ${text(512)} \n` }), {});
  });

  it('counts each emoji as one character', () => {
    assert.deepEqual(review({ name: '😀'.repeat(255), text: '😀'.repeat(512) }), {});
    assert.match(review({ name: '😀'.repeat(256) }).name ?? '', /saat ini 256/);
    assert.match(review({ text: '😀'.repeat(513) }).text ?? '', /saat ini 513/);
  });

  it('counts an emoji with a skin tone as its two code points, like the API', () => {
    assert.deepEqual(review({ text: '👍🏽'.repeat(256) }), {});
    assert.match(review({ text: '👍🏽'.repeat(256) + 'a' }).text ?? '', /saat ini 513/);
  });

  it('counts each line break as one character', () => {
    assert.deepEqual(review({ text: 'a'.repeat(510) + '\nb' }), {});
    assert.match(review({ text: 'a'.repeat(511) + '\nb' }).text ?? '', /saat ini 513\)\.$/);
    assert.match(review({ text: 'a\n'.repeat(256) + 'b' }).text ?? '', /saat ini 513/);
  });
});

describe('reviewValidationErrors', () => {
  it('puts the first message of each review field under that field', () => {
    assert.deepEqual(
      reviewValidationErrors({
        name: ['Nama terlalu panjang.', 'Kedua'],
        text: ['Ulasan terlalu panjang.'],
        destination_slug: ['Destinasi yang dipilih tidak ditemukan.'],
        rating: ['Rating maksimal 5.'],
      }),
      {
        fieldErrors: {
          name: 'Nama terlalu panjang.',
          text: 'Ulasan terlalu panjang.',
          destination_slug: 'Destinasi yang dipilih tidak ditemukan.',
          rating: 'Rating maksimal 5.',
        },
        otherMessages: [],
      }
    );
  });

  it('keeps every message of other keys apart, one per message', () => {
    assert.deepEqual(reviewValidationErrors({ name: 'Nama salah.', captcha: ['Satu', 'Dua'] }), {
      fieldErrors: { name: 'Nama salah.' },
      otherMessages: ['Satu', 'Dua'],
    });
  });

  it('skips blank and non-string messages', () => {
    assert.deepEqual(reviewValidationErrors({ name: [' ', 'Nama salah.'], text: [], other: [42, ''] }), {
      fieldErrors: { name: 'Nama salah.' },
      otherMessages: [],
    });
  });

  it('returns nothing for a body without field errors', () => {
    for (const errors of [undefined, null, [], 'pesan']) {
      assert.deepEqual(reviewValidationErrors(errors), { fieldErrors: {}, otherMessages: [] });
    }
  });
});
