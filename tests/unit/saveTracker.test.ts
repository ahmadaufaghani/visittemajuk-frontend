import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSaveTracker } from '../../src/utils/saveTracker.ts';

/** A tracker plus a log of the busy flag it reports, like the form's isSaving state. */
function trackerWithBusyLog() {
  const busy: boolean[] = [];
  const tracker = createSaveTracker((isBusy) => busy.push(isBusy));
  return { tracker, busy };
}

describe('createSaveTracker', () => {
  it('marks the form busy for a save and releases it when that save finishes', () => {
    const { tracker, busy } = trackerWithBusyLog();
    const save = tracker.start();

    assert.equal(save.isCurrent(), true);
    save.finish();

    assert.deepEqual(busy, [true, false]);
    assert.equal(save.isCurrent(), true);
  });

  it('releases the busy flag of an old save when the form switches record, and the old save stays stale', () => {
    const { tracker, busy } = trackerWithBusyLog();
    const recordA = tracker.start();

    tracker.switchRecord();

    assert.deepEqual(busy, [true, false]);
    assert.equal(recordA.isCurrent(), false);
  });

  it('does not let an old save release the busy flag of the save started on the next record', () => {
    const { tracker, busy } = trackerWithBusyLog();
    const recordA = tracker.start();
    tracker.switchRecord();
    const recordB = tracker.start();

    recordA.finish();

    assert.deepEqual(busy, [true, false, true]);
    assert.equal(recordB.isCurrent(), true);
    recordB.finish();
    assert.deepEqual(busy, [true, false, true, false]);
  });

  it('keeps an old save stale after the admin comes back to the same record', () => {
    const { tracker, busy } = trackerWithBusyLog();
    const firstVisit = tracker.start();
    tracker.switchRecord(); // A to B
    tracker.switchRecord(); // B back to A

    assert.equal(firstVisit.isCurrent(), false);
    firstVisit.finish();
    assert.deepEqual(busy, [true, false]);
  });

  it('switching record with no save in progress does not report a busy change', () => {
    const { tracker, busy } = trackerWithBusyLog();
    tracker.switchRecord();
    assert.deepEqual(busy, []);
  });
});
