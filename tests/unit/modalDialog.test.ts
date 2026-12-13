import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createScrollLock, nextTrapIndex } from '../../src/utils/modalDialog.ts';

describe('nextTrapIndex', () => {
  it('wraps Tab from the last element to the first', () => {
    assert.equal(nextTrapIndex(2, 3, false), 0);
  });

  it('wraps Shift+Tab from the first element to the last', () => {
    assert.equal(nextTrapIndex(0, 3, true), 2);
  });

  it('leaves Tab between inner elements to the browser', () => {
    assert.equal(nextTrapIndex(0, 3, false), null);
    assert.equal(nextTrapIndex(1, 3, false), null);
    assert.equal(nextTrapIndex(1, 3, true), null);
    assert.equal(nextTrapIndex(2, 3, true), null);
  });

  it('pulls focus from outside the list back to the first or last element', () => {
    assert.equal(nextTrapIndex(-1, 3, false), 0);
    assert.equal(nextTrapIndex(-1, 3, true), 2);
  });

  it('keeps a single element focused in both directions', () => {
    assert.equal(nextTrapIndex(0, 1, false), 0);
    assert.equal(nextTrapIndex(0, 1, true), 0);
  });

  it('returns -1 when there is nothing to focus', () => {
    assert.equal(nextTrapIndex(-1, 0, false), -1);
    assert.equal(nextTrapIndex(-1, 0, true), -1);
  });
});

describe('createScrollLock', () => {
  const makeTarget = (overflow = 'auto') => ({ style: { overflow } });

  it('hides overflow and restores the previous value on release', () => {
    const target = makeTarget('scroll');
    const lock = createScrollLock(() => target);
    const release = lock.acquire();
    assert.equal(target.style.overflow, 'hidden');
    release();
    assert.equal(target.style.overflow, 'scroll');
  });

  it('keeps the lock until every stacked holder releases', () => {
    const target = makeTarget('');
    const lock = createScrollLock(() => target);
    const releaseOuter = lock.acquire();
    const releaseInner = lock.acquire();
    releaseOuter();
    assert.equal(target.style.overflow, 'hidden');
    releaseInner();
    assert.equal(target.style.overflow, '');
  });

  it('ignores a repeated release from the same holder', () => {
    const target = makeTarget('auto');
    const lock = createScrollLock(() => target);
    const releaseOuter = lock.acquire();
    const releaseInner = lock.acquire();
    releaseInner();
    releaseInner();
    assert.equal(target.style.overflow, 'hidden');
    releaseOuter();
    assert.equal(target.style.overflow, 'auto');
  });

  it('keeps the lock when an inner holder releases before an outer holder', () => {
    const target = makeTarget('scroll');
    const lock = createScrollLock(() => target);
    const releaseOuter = lock.acquire();
    const releaseInner = lock.acquire();
    releaseInner();
    assert.equal(target.style.overflow, 'hidden');
    releaseOuter();
    assert.equal(target.style.overflow, 'scroll');
  });

  it('keeps the lock across a remount cycle while another holder stays active', () => {
    const target = makeTarget('auto');
    const lock = createScrollLock(() => target);
    const releaseDrawer = lock.acquire();
    const releaseModalFirstMount = lock.acquire();
    releaseModalFirstMount();
    assert.equal(target.style.overflow, 'hidden');
    const releaseModalRemount = lock.acquire();
    releaseDrawer();
    assert.equal(target.style.overflow, 'hidden');
    releaseModalRemount();
    assert.equal(target.style.overflow, 'auto');
  });

  it('saves the value present at the next first acquire', () => {
    const target = makeTarget('auto');
    const lock = createScrollLock(() => target);
    lock.acquire()();
    target.style.overflow = 'clip';
    const release = lock.acquire();
    release();
    assert.equal(target.style.overflow, 'clip');
  });
});
