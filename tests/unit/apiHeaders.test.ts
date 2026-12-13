import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildApiHeaders } from '../../src/lib/apiHeaders.ts';

describe('buildApiHeaders', () => {
  it('sends only Accept when there is no body', () => {
    assert.deepEqual(buildApiHeaders(undefined), { Accept: 'application/json' });
  });

  it('marks an object body as JSON', () => {
    assert.deepEqual(buildApiHeaders({ name: 'Pantai' }), {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
  });

  it('leaves Content-Type to the browser for a FormData body', () => {
    const form = new FormData();
    form.append('name', 'Pantai');

    assert.deepEqual(buildApiHeaders(form), { Accept: 'application/json' });
  });

  it('adds a bearer token when one is given', () => {
    assert.deepEqual(buildApiHeaders(undefined, 'abc'), {
      Accept: 'application/json',
      Authorization: 'Bearer abc',
    });
  });

  for (const token of [null, undefined, '']) {
    it(`omits Authorization when the token is ${JSON.stringify(token) ?? 'undefined'}`, () => {
      assert.deepEqual(buildApiHeaders({ name: 'Pantai' }, token), {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      });
    });
  }
});
