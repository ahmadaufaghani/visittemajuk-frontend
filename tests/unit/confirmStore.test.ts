import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createConfirmStore } from '../../src/utils/confirmStore.ts';

function recorder() {
  const calls: string[] = [];
  return {
    calls,
    options: (name: string, withCancel = true) => ({
      message: `pesan ${name}`,
      onConfirm: () => calls.push(`${name}:confirm`),
      onCancel: withCancel ? () => calls.push(`${name}:cancel`) : undefined,
    }),
  };
}

describe('createConfirmStore', () => {
  it('starts closed and shows a request with the default texts', () => {
    const store = createConfirmStore();
    assert.equal(store.getSnapshot(), null);

    store.show({ message: 'Hapus data ini?', onConfirm: () => {} });

    const request = store.getSnapshot();
    assert.ok(request);
    assert.equal(request.title, 'Konfirmasi');
    assert.equal(request.message, 'Hapus data ini?');
    assert.equal(request.confirmText, 'Ya');
    assert.equal(request.cancelText, 'Batal');
  });

  it('keeps custom texts', () => {
    const store = createConfirmStore();
    store.show({
      title: 'Logout',
      message: 'Keluar dari panel admin?',
      confirmText: 'Keluar',
      cancelText: 'Tetap di sini',
      onConfirm: () => {},
    });

    const request = store.getSnapshot();
    assert.equal(request?.title, 'Logout');
    assert.equal(request?.confirmText, 'Keluar');
    assert.equal(request?.cancelText, 'Tetap di sini');
  });

  it('calls onConfirm exactly once and closes', () => {
    const { calls, options } = recorder();
    const store = createConfirmStore();
    store.show(options('a'));
    const { id } = store.getSnapshot()!;

    store.confirm(id);
    store.confirm(id);
    store.cancel(id);

    assert.deepEqual(calls, ['a:confirm']);
    assert.equal(store.getSnapshot(), null);
  });

  it('calls onCancel exactly once for every cancel path (button, Escape, backdrop)', () => {
    const { calls, options } = recorder();
    const store = createConfirmStore();
    store.show(options('a'));
    const { id } = store.getSnapshot()!;

    // Batal, Escape, and a backdrop click all end up as cancel(id).
    store.cancel(id);
    store.cancel(id);
    store.confirm(id);

    assert.deepEqual(calls, ['a:cancel']);
    assert.equal(store.getSnapshot(), null);
  });

  it('closes without error when onCancel is missing', () => {
    const { calls, options } = recorder();
    const store = createConfirmStore();
    store.show(options('a', false));

    store.cancel(store.getSnapshot()!.id);

    assert.deepEqual(calls, []);
    assert.equal(store.getSnapshot(), null);
  });

  it('cancels the open request before showing a new one', () => {
    const { calls, options } = recorder();
    const store = createConfirmStore();
    const seen: Array<string | null> = [];
    store.subscribe(() => {
      const request = store.getSnapshot();
      seen.push(request ? request.message : null);
    });

    store.show(options('a'));
    const first = store.getSnapshot()!;
    store.show(options('b'));
    const second = store.getSnapshot()!;

    assert.deepEqual(calls, ['a:cancel']);
    assert.notEqual(second.id, first.id);
    assert.equal(second.message, 'pesan b');
    assert.deepEqual(seen, ['pesan a', 'pesan b']);

    // A late action on the replaced request does nothing.
    store.confirm(first.id);
    assert.deepEqual(calls, ['a:cancel']);
    assert.equal(store.getSnapshot()?.id, second.id);

    store.confirm(second.id);
    assert.deepEqual(calls, ['a:cancel', 'b:confirm']);
  });

  it('keeps a request opened from inside onConfirm', () => {
    const store = createConfirmStore();
    const calls: string[] = [];
    store.show({
      message: 'pertama',
      onConfirm: () => {
        calls.push('first:confirm');
        store.show({ message: 'kedua', onConfirm: () => calls.push('second:confirm') });
      },
      onCancel: () => calls.push('first:cancel'),
    });

    store.confirm(store.getSnapshot()!.id);

    assert.deepEqual(calls, ['first:confirm']);
    assert.equal(store.getSnapshot()?.message, 'kedua');
  });

  it('cancels a request opened from the onCancel of a replaced request', () => {
    const store = createConfirmStore();
    const calls: string[] = [];
    store.show({
      message: 'a',
      onConfirm: () => {},
      onCancel: () => {
        calls.push('a:cancel');
        store.show({ message: 'dari onCancel', onConfirm: () => {}, onCancel: () => calls.push('nested:cancel') });
      },
    });

    store.show({ message: 'b', onConfirm: () => {} });

    assert.deepEqual(calls, ['a:cancel', 'nested:cancel']);
    assert.equal(store.getSnapshot()?.message, 'b');
  });

  it('stops notifying after unsubscribe', () => {
    const store = createConfirmStore();
    let count = 0;
    const unsubscribe = store.subscribe(() => {
      count += 1;
    });

    store.show({ message: 'a', onConfirm: () => {} });
    unsubscribe();
    store.cancel(store.getSnapshot()!.id);

    assert.equal(count, 1);
  });
});
