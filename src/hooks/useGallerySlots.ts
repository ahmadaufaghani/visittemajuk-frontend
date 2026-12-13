import { useCallback, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import type { GallerySlot, GalleryUploadResult } from '../utils/gallerySlots';
import { createSaveTracker } from '../utils/saveTracker';

const withoutSlotError = (errors: Record<number, string>, slotId: number) => {
  const next = { ...errors };
  delete next[slotId];
  return next;
};

/**
 * State for the gallery file rows of an admin form whose instance survives route changes
 * (the add and edit routes render the same component without a key).
 *
 * Slots and their error messages are cleared whenever `recordKey` (the route's record id)
 * changes, so they never follow the admin to another record or to the add form. The one
 * exception is `keepSlotsFor`: the form calls it right before it moves itself from the add
 * route to the edit route of the record it just created, so the failed slots stay visible.
 *
 * `trackSave` starts a save that can outlive the record: it sets `isSaving`, and its
 * `isCurrent` check turns false for good once the form shows another record, moves to another
 * mode, or unmounts (coming back to the same record does not revive it). The switch also
 * clears `isSaving`, so a form reused for the next record is not locked by the old save, and
 * the old save's `finish` cannot clear the busy flag of a newer one.
 */
export function useGallerySlots(recordKey: string | undefined) {
  const nextSlotIdRef = useRef(1);
  const keepForRecordRef = useRef<string | null>(null);
  const [slots, setSlots] = useState<GallerySlot[]>([]);
  const [slotErrors, setSlotErrors] = useState<Record<number, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveTracker] = useState(() => createSaveTracker(setIsSaving));

  // Layout effects run in the same commit as the route change, so a save that settles right
  // after the new record renders already sees itself as stale.
  useLayoutEffect(() => {
    const keep = keepForRecordRef.current !== null && keepForRecordRef.current === recordKey;
    keepForRecordRef.current = null;
    if (keep) {
      return;
    }
    saveTracker.switchRecord();
    setSlots([]);
    setSlotErrors({});
  }, [recordKey, saveTracker]);

  useLayoutEffect(() => () => saveTracker.switchRecord(), [saveTracker]);

  const addSlot = useCallback(() => {
    const id = nextSlotIdRef.current++;
    setSlots((prev) => [...prev, { id, file: null }]);
  }, []);

  const removeSlot = useCallback((slotId: number) => {
    setSlots((prev) => prev.filter((slot) => slot.id !== slotId));
    setSlotErrors((prev) => withoutSlotError(prev, slotId));
  }, []);

  const pickFile = useCallback((slotId: number, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input so picking the same file again still fires onChange; the row shows
    // the file name from state instead.
    event.target.value = '';
    // A cancelled dialog leaves an empty list: keep the slot as it was.
    if (!file) {
      return;
    }
    setSlots((prev) => prev.map((slot) => (slot.id === slotId ? { ...slot, file } : slot)));
    setSlotErrors((prev) => withoutSlotError(prev, slotId));
  }, []);

  const clearSlotErrors = useCallback(() => setSlotErrors({}), []);

  /** Drops the slots that uploaded and shows a message next to each slot that failed. */
  const applyUploadResult = useCallback(<G>(result: GalleryUploadResult<G>) => {
    const uploadedIds = new Set(result.uploaded.map(({ id }) => id));
    setSlots((prev) => prev.filter((slot) => !uploadedIds.has(slot.id)));
    setSlotErrors(Object.fromEntries(result.failed.map(({ id, message }) => [id, message])));
  }, []);

  /** Marks the form busy and returns the save's `isCurrent` check and `finish` release. */
  const trackSave = useCallback(() => saveTracker.start(), [saveTracker]);

  const keepSlotsFor = useCallback((nextRecordKey: string) => {
    keepForRecordRef.current = nextRecordKey;
  }, []);

  return {
    slots,
    slotErrors,
    isSaving,
    addSlot,
    removeSlot,
    pickFile,
    clearSlotErrors,
    applyUploadResult,
    trackSave,
    keepSlotsFor,
  };
}
