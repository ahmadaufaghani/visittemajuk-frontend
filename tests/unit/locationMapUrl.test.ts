import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LOCATION_MAP_MAX_LENGTH,
  locationMapApiError,
  locationMapEmbedError,
  locationMapLinkError,
  toGoogleMapsEmbedUrl,
  toLocationMapLink,
} from '../../src/utils/locationMapUrl.ts';

// The same vectors as the backend's tests/Unit/Rules/LocationMapRulesTest.php, so
// the form and the API agree on every value.
const EMBED =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3989.2!2d109.17!3d2.01!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2sPantai%20Temajuk!5e0!3m2!1sid!2sid!4v1700000000000!5m2!1sid!2sid';

const padded = (base: string, length: number) => base + '1'.repeat(length - base.length);
const EMBED_BASE = 'https://www.google.com/maps/embed?pb=!1m';

const acceptedEmbeds: Record<string, string> = {
  'real embed': EMBED,
  'short pb': 'https://www.google.com/maps/embed?pb=!1m18',
  'uppercase scheme and host': 'HTTPS://WWW.GOOGLE.COM/maps/embed?pb=!1m18',
  'encoded pb': 'https://www.google.com/maps/embed?pb=%211m18',
  'raw non-ASCII pb': 'https://www.google.com/maps/embed?pb=!2sPantai Témajuk',
  '512 characters': padded(EMBED_BASE, 512),
};

const rejectedEmbeds: Record<string, string> = {
  'share link': 'https://maps.app.goo.gl/AbCdEf123',
  'place link': 'https://www.google.com/maps/place/Pantai+Temajuk',
  http: 'http://www.google.com/maps/embed?pb=!1m18',
  'host suffix': 'https://www.google.com.evil.test/maps/embed?pb=!1m18',
  'host prefix': 'https://evilwww.google.com/maps/embed?pb=!1m18',
  'bare google host': 'https://google.com/maps/embed?pb=!1m18',
  'maps subdomain': 'https://maps.google.com/maps/embed?pb=!1m18',
  'trailing dot host': 'https://www.google.com./maps/embed?pb=!1m18',
  userinfo: 'https://user:pass@www.google.com/maps/embed?pb=!1m18',
  'empty userinfo': 'https://@www.google.com/maps/embed?pb=!1m18',
  'userinfo host swap': 'https://www.google.com@evil.test/maps/embed?pb=!1m18',
  'nonstandard port': 'https://www.google.com:8443/maps/embed?pb=!1m18',
  'explicit default port': 'https://www.google.com:443/maps/embed?pb=!1m18',
  'trailing slash path': 'https://www.google.com/maps/embed/?pb=!1m18',
  'longer path': 'https://www.google.com/maps/embed/v1?pb=!1m18',
  'uppercase path': 'https://www.google.com/Maps/embed?pb=!1m18',
  'dot segments': 'https://www.google.com/maps/x/../embed?pb=!1m18',
  'encoded path': 'https://www.google.com/maps/%65mbed?pb=!1m18',
  'no query': 'https://www.google.com/maps/embed',
  'empty query': 'https://www.google.com/maps/embed?',
  'empty pb': 'https://www.google.com/maps/embed?pb=',
  'blank pb': 'https://www.google.com/maps/embed?pb=%20',
  'no-break space pb': 'https://www.google.com/maps/embed?pb=%C2%A0',
  'plus pb': 'https://www.google.com/maps/embed?pb=+',
  'pb without value': 'https://www.google.com/maps/embed?pb',
  'double pb': 'https://www.google.com/maps/embed?pb=!1m18&pb=!2m3',
  'extra parameter': 'https://www.google.com/maps/embed?pb=!1m18&z=10',
  'trailing ampersand': 'https://www.google.com/maps/embed?pb=!1m18&',
  'leading ampersand': 'https://www.google.com/maps/embed?&pb=!1m18',
  'array pb': 'https://www.google.com/maps/embed?pb[]=!1m18',
  'encoded key': 'https://www.google.com/maps/embed?p%62=!1m18',
  'malformed escape': 'https://www.google.com/maps/embed?pb=%zz',
  'invalid utf-8 escape': 'https://www.google.com/maps/embed?pb=%FF',
  fragment: 'https://www.google.com/maps/embed?pb=!1m18#x',
  'empty fragment': 'https://www.google.com/maps/embed?pb=!1m18#',
  backslashes: 'https:\\\\www.google.com\\maps\\embed?pb=!1m18',
  'inner tab': 'https://www.google.com/maps/em\tbed?pb=!1m18',
  'inner space': 'https://www.google.com/maps/embed?pb=!1m18 !2m3',
  javascript: 'javascript:alert(1)',
  data: 'data:text/html,<script>alert(1)</script>',
  'protocol relative': '//www.google.com/maps/embed?pb=!1m18',
  'without protocol': 'www.google.com/maps/embed?pb=!1m18',
  relative: '/maps/embed?pb=!1m18',
  'iframe markup': `<iframe src="${EMBED}"></iframe>`,
  '513 characters': padded(EMBED_BASE, 513),
};

describe('toGoogleMapsEmbedUrl', () => {
  for (const [name, url] of Object.entries(acceptedEmbeds)) {
    it(`accepts ${name}`, () => {
      assert.notEqual(toGoogleMapsEmbedUrl(url), null);
    });
  }

  for (const [name, url] of Object.entries(rejectedEmbeds)) {
    it(`rejects ${name}`, () => {
      assert.equal(toGoogleMapsEmbedUrl(url), null);
    });
  }

  it('returns the normalized url after trimming', () => {
    assert.equal(
      toGoogleMapsEmbedUrl('  HTTPS://WWW.GOOGLE.COM/maps/embed?pb=!1m18  '),
      'https://www.google.com/maps/embed?pb=!1m18',
    );
  });

  it('treats an empty or missing value as no map', () => {
    assert.equal(toGoogleMapsEmbedUrl(''), null);
    assert.equal(toGoogleMapsEmbedUrl('   '), null);
    assert.equal(toGoogleMapsEmbedUrl(null), null);
    assert.equal(toGoogleMapsEmbedUrl(undefined), null);
  });
});

// Mirrors locationMapDestinationRejected() in the backend's LocationMapValidationTest.php.
const DESTINATION_URL_RULE_REJECTED = [
  'https://example.com/a b',
  'https://example.com/a|b',
  'https://example.com/%zz',
  'https://example.com/{x}',
  'http://example.com\\a',
  'https://example.com/a"b',
  'https://example.com/a<b',
  'https://example.com/a^b',
  'https://example.com/a`b',
  'https://exa mple.com/peta',
];

describe('toLocationMapLink', () => {
  const accepted = [
    'https://maps.app.goo.gl/AbCdEf123',
    'https://www.google.com/maps/place/Pantai+Temajuk/@1.9,109.6,15z',
    'http://example.com/peta',
    'HTTPS://example.com/peta',
    EMBED,
    padded('https://example.com/', LOCATION_MAP_MAX_LENGTH),
    'http://localhost:8000/peta',
    'https://example.com/peta?titik[]=1',
    'https://bücher.example/peta',
    'http://[2001:db8::1]:8080/peta',
  ];
  const rejected = [
    'javascript:alert(1)',
    'ftp://example.com/peta',
    'data:text/html,<script>alert(1)</script>',
    'mailto:admin@example.com',
    '/maps/embed?pb=!1m18',
    '//www.google.com/maps',
    'maps.google.com/foo',
    'http:example.com',
    'https:/example.com',
    'https:///example.com',
    padded('https://example.com/', LOCATION_MAP_MAX_LENGTH + 1),
    // Rejected by the backend's `url` rule although the URL parser would encode them.
    ...DESTINATION_URL_RULE_REJECTED,
  ];

  for (const url of accepted) {
    it(`accepts ${url.slice(0, 60)}`, () => {
      assert.notEqual(toLocationMapLink(url), null);
    });
  }

  for (const url of rejected) {
    it(`rejects ${url.slice(0, 60)}`, () => {
      assert.equal(toLocationMapLink(url), null);
    });
  }

  it('treats an empty or missing value as no map', () => {
    assert.equal(toLocationMapLink(''), null);
    assert.equal(toLocationMapLink(null), null);
    assert.equal(toLocationMapLink(undefined), null);
  });
});

describe('locationMapEmbedError', () => {
  it('allows an empty value', () => {
    assert.equal(locationMapEmbedError(''), null);
    assert.equal(locationMapEmbedError('   '), null);
  });

  it('allows a valid embed with surrounding spaces', () => {
    assert.equal(locationMapEmbedError(`  ${EMBED}  `), null);
  });

  it('counts characters after trimming', () => {
    assert.equal(locationMapEmbedError(` ${padded(EMBED_BASE, 512)} `), null);
  });

  it('names the length limit', () => {
    assert.equal(
      locationMapEmbedError(padded(EMBED_BASE, 513)),
      'Tautan peta tidak boleh lebih dari 512 karakter.',
    );
  });

  it('asks for the embed src', () => {
    assert.equal(
      locationMapEmbedError('https://maps.app.goo.gl/AbCdEf123'),
      'Tautan peta harus berupa URL src dari kode sematan Google Maps, bukan tautan berbagi atau kode iframe.',
    );
  });
});

describe('locationMapLinkError', () => {
  for (const url of DESTINATION_URL_RULE_REJECTED) {
    it(`blocks ${url} before the API rejects it`, () => {
      assert.equal(
        locationMapLinkError(url),
        'Tautan peta harus berupa URL lengkap yang diawali http:// atau https://.',
      );
    });
  }

  it('allows an empty value', () => {
    assert.equal(locationMapLinkError(''), null);
    assert.equal(locationMapLinkError('   '), null);
  });

  it('allows a share link', () => {
    assert.equal(locationMapLinkError(' https://maps.app.goo.gl/AbCdEf123 '), null);
  });

  it('names the length limit', () => {
    assert.equal(
      locationMapLinkError(padded('https://example.com/', 513)),
      'Tautan peta tidak boleh lebih dari 512 karakter.',
    );
  });

  it('asks for an absolute http(s) url', () => {
    assert.equal(
      locationMapLinkError('javascript:alert(1)'),
      'Tautan peta harus berupa URL lengkap yang diawali http:// atau https://.',
    );
  });
});

describe('locationMapApiError', () => {
  it('returns the messages on the given key of a 422 body', () => {
    assert.equal(
      locationMapApiError({ locationMap: ['Tautan peta harus berupa URL lengkap.'], title: ['Wajib.'] }, 'locationMap'),
      'Tautan peta harus berupa URL lengkap.',
    );
    assert.equal(locationMapApiError({ location_map: [' Satu. ', '', 'Dua.'] }, 'location_map'), 'Satu. Dua.');
  });

  it('returns null when the key has no usable message', () => {
    assert.equal(locationMapApiError(undefined, 'locationMap'), null);
    assert.equal(locationMapApiError({}, 'locationMap'), null);
    assert.equal(locationMapApiError({ location_map: ['Salah.'] }, 'locationMap'), null);
    assert.equal(locationMapApiError({ locationMap: ['  '] }, 'locationMap'), null);
    assert.equal(locationMapApiError({ locationMap: 'bukan array' as unknown as string[] }, 'locationMap'), null);
  });
});
