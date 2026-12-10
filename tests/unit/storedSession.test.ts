import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveStoredSessionChange } from '../../src/utils/storedSession.ts';

describe('resolveStoredSessionChange', () => {
  it('ignores a stored token equal to the active token', () => {
    assert.equal(resolveStoredSessionChange('token-a', 'token-a'), 'ignore');
  });

  it('clears the session when the stored token is removed while this tab holds one', () => {
    assert.equal(resolveStoredSessionChange('token-a', null), 'clear');
  });

  it('treats an empty stored token as removed', () => {
    assert.equal(resolveStoredSessionChange('token-a', ''), 'clear');
  });

  it('ignores a removed token when this tab has no session either', () => {
    assert.equal(resolveStoredSessionChange(null, null), 'ignore');
    assert.equal(resolveStoredSessionChange(null, ''), 'ignore');
  });

  it('adopts a different stored token', () => {
    assert.equal(resolveStoredSessionChange('token-a', 'token-b'), 'adopt');
  });

  it('adopts a stored token when this tab has no session', () => {
    assert.equal(resolveStoredSessionChange(null, 'token-b'), 'adopt');
  });
});
