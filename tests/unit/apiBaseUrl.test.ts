import assert from 'node:assert/strict';
import { it } from 'node:test';
import { normalizeApiBaseUrl } from '../../src/lib/apiBaseUrl.ts';

it('normalizes a configured API base and derives the storage origin', () => {
  const cases = [
    ['http://localhost:8000/api/', 'http://localhost:8000/api', 'http://localhost:8000'],
    ['  /api///  ', '/api', ''],
    ['/', '', ''],
    ['http://localhost:8000/', 'http://localhost:8000', 'http://localhost:8000'],
    ['/prefix///api/', '/prefix///api', '/prefix'],
    ['/my-api/', '/my-api', '/my-api'],
    ['http://api/', 'http://api', 'http://api'],
    ['//api/', '//api', '//api'],
  ];

  for (const [configured, apiBase, storageBaseUrl] of cases) {
    assert.deepEqual(normalizeApiBaseUrl(configured, '/api'), { apiBase, storageBaseUrl }, configured);
  }
});

it('uses the supplied default for an unset or blank value', () => {
  for (const configured of [undefined, '', '  \t']) {
    assert.deepEqual(normalizeApiBaseUrl(configured, '/api'), {
      apiBase: '/api',
      storageBaseUrl: '',
    });
    assert.deepEqual(normalizeApiBaseUrl(configured, 'http://localhost:8000/api'), {
      apiBase: 'http://localhost:8000/api',
      storageBaseUrl: 'http://localhost:8000',
    });
  }
});
