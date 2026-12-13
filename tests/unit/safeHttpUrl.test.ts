import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toSafeHttpUrl } from '../../src/utils/safeHttpUrl.ts';

describe('toSafeHttpUrl', () => {
  it('accepts http and https urls', () => {
    assert.equal(toSafeHttpUrl('http://example.com/a'), 'http://example.com/a');
    assert.equal(
      toSafeHttpUrl('https://instagram.com/visittemajuk'),
      'https://instagram.com/visittemajuk',
    );
  });

  it('accepts an uppercase scheme and returns the normalized url', () => {
    assert.equal(
      toSafeHttpUrl('HTTPS://instagram.com/visittemajuk'),
      'https://instagram.com/visittemajuk',
    );
  });

  it('trims surrounding whitespace', () => {
    assert.equal(toSafeHttpUrl('  https://example.com/x  '), 'https://example.com/x');
  });

  const rejected = [
    '',
    '   ',
    'smb://attacker.example/share',
    'file:///etc/passwd',
    'ftp://example.com/a',
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<h1>x</h1>',
    'mailto:test@example.com',
    'ms-excel://example.com/a',
    '//evil.com',
    '/destinasi',
    'example.com',
    'http:example.com',
    'https:/example.com',
    'https:///example.com',
    'https:\\\\evil.com',
    'http://',
    'https://exa mple.com',
  ];

  for (const url of rejected) {
    it(`rejects ${JSON.stringify(url)}`, () => {
      assert.equal(toSafeHttpUrl(url), null);
    });
  }
});
