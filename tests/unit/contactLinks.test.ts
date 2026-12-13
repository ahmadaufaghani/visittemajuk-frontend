import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toMailtoHref, toTelHref } from '../../src/utils/contactLinks.ts';

describe('toTelHref', () => {
  it('strips spaces, dashes, dots, and parentheses from valid phone numbers', () => {
    assert.equal(toTelHref('+62 8123 4567 890'), 'tel:+6281234567890');
    assert.equal(toTelHref('0812-3456-7890'), 'tel:081234567890');
    assert.equal(toTelHref('(0562) 123.456-78'), 'tel:056212345678');
    assert.equal(toTelHref('  +62 (812) 3456.7890  '), 'tel:+6281234567890');
  });

  const rejected = [
    '',
    '   ',
    '+',
    '---',
    '().-',
    'Hubungi admin',
    '+62 812 abc',
    '++628123456',
    '0812+3456',
    'tel:+628123456',
    'javascript:alert(1)',
  ];

  for (const phone of rejected) {
    it(`rejects ${JSON.stringify(phone)}`, () => {
      assert.equal(toTelHref(phone), null);
    });
  }
});

describe('toMailtoHref', () => {
  it('returns mailto href for valid trimmed email addresses', () => {
    assert.equal(toMailtoHref('info@visittemajuk.id'), 'mailto:info@visittemajuk.id');
    assert.equal(toMailtoHref('  admin+info@sub.visittemajuk.co.id  '), 'mailto:admin+info@sub.visittemajuk.co.id');
    assert.equal(toMailtoHref('user.name_1-2@example.org'), 'mailto:user.name_1-2@example.org');
  });

  const rejected = [
    '',
    '   ',
    'bukan-email',
    '@visittemajuk.id',
    'info@',
    'info@localhost',
    'info@.id',
    'info@visittemajuk.',
    'info@visit..temajuk.id',
    'info @visittemajuk.id',
    'info@visit temajuk.id',
    'a@b@c.com',
    'mailto:info@visittemajuk.id',
    'info@visittemajuk.id?subject=hi',
    'javascript:alert(1)@example.com',
  ];

  for (const email of rejected) {
    it(`rejects ${JSON.stringify(email)}`, () => {
      assert.equal(toMailtoHref(email), null);
    });
  }
});
