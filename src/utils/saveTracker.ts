// DOM-free ownership of a form's busy flag for saves that can outlive the record they started on.

export interface TrackedSave {
  /** True until the form switches to another record or mode, or unmounts. */
  isCurrent: () => boolean;
  /** Clears the busy flag, but only while this save still owns it. */
  finish: () => void;
}

export interface SaveTracker {
  /** Marks the form busy and returns the handle of the new save. */
  start: () => TrackedSave;
  /**
   * Call when the form shows another record or mode, or unmounts. Every earlier save turns
   * stale for good, even when the admin comes back to the same record, and the busy flag of
   * a save in progress is released so the next form is not locked.
   */
  switchRecord: () => void;
}

export function createSaveTracker(setBusy: (isBusy: boolean) => void): SaveTracker {
  let generation = 0;
  let owner: object | null = null;

  return {
    start() {
      const startedIn = generation;
      const save = {
        isCurrent: () => generation === startedIn,
        finish: () => {
          if (owner === save) {
            owner = null;
            setBusy(false);
          }
        },
      };
      owner = save;
      setBusy(true);
      return save;
    },
    switchRecord() {
      generation++;
      if (owner !== null) {
        owner = null;
        setBusy(false);
      }
    },
  };
}
