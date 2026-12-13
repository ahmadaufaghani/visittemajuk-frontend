// DOM-free gallery upload logic shared by the admin forms that upload gallery images one request per file.

/** One row of the gallery picker; `file` stays null until the admin picks a file. */
export interface GallerySlot {
  id: number;
  file: File | null;
}

export interface GalleryUploadResult<G> {
  /** Slots whose upload succeeded, with the gallery the server created, in slot order. */
  uploaded: { id: number; gallery: G }[];
  /** Slots whose upload failed, with the message to show next to the slot. */
  failed: { id: number; message: string }[];
}

/**
 * Uploads every filled slot one request at a time, in slot order, and keeps going after a
 * failure so one bad file does not block the rest. Empty slots send no request.
 */
export async function uploadGallerySlots<G>(
  slots: GallerySlot[],
  upload: (file: File) => Promise<G>,
  describeError: (error: unknown) => string,
): Promise<GalleryUploadResult<G>> {
  const result: GalleryUploadResult<G> = { uploaded: [], failed: [] };

  for (const slot of slots) {
    if (!slot.file) {
      continue;
    }

    try {
      result.uploaded.push({ id: slot.id, gallery: await upload(slot.file) });
    } catch (error) {
      result.failed.push({ id: slot.id, message: describeError(error) });
    }
  }

  return result;
}

/**
 * Picks the message shown next to a failed gallery slot. Pass the API error's fields, or null
 * when the request failed without an API response (for example a network error).
 */
export function galleryUploadErrorMessage(
  apiError: { message: string; errors?: Record<string, string[]> } | null,
): string {
  if (!apiError) {
    return 'Gambar gagal diunggah. Periksa koneksi lalu coba lagi.';
  }

  return apiError.errors?.image?.[0] ?? apiError.message;
}

/**
 * The notice for a save whose form the admin left before the gallery uploads finished, or
 * null when nothing failed. The total counts filled slots only.
 */
export function galleryLeftFormFailureMessage(
  moduleLabel: string,
  title: string,
  result: GalleryUploadResult<unknown>,
): string | null {
  const failed = result.failed.length;
  if (failed === 0) {
    return null;
  }

  const total = failed + result.uploaded.length;
  return (
    `${moduleLabel} ‘${title}’ tersimpan, tetapi ${failed} dari ${total} gambar galeri ` +
    'gagal diunggah. Buka kembali form untuk mengunggah ulang.'
  );
}

export interface GallerySaveOptions<R, G> {
  /** The slots as they were at submit; later edits to the form do not change this save. */
  slots: GallerySlot[];
  /** Module name and record title at submit, used in the notice after the form is left. */
  moduleLabel: string;
  title: string;
  /** True while the form still shows the record and mode this save started from. */
  isCurrent: () => boolean;
  saveRecord: () => Promise<R>;
  uploadFile: (record: R, file: File) => Promise<G>;
  describeError: (error: unknown) => string;
  /** Runs after the main save only while the form is still current. */
  onRecordSaved: (record: R) => void;
  /** Runs after the last upload only while the form is still current. */
  onUploadsFinished: (record: R, result: GalleryUploadResult<G>) => void;
  /** Runs once after the last upload when the form was left and at least one upload failed. */
  notifyLeftForm: (message: string) => void;
}

/**
 * Saves the main record, then uploads the gallery slots to it. The uploads go to the saved
 * record even after the admin leaves the form, but then the form's state is left alone and a
 * failure is reported with one notice instead. A failed main save is rethrown and nothing is
 * uploaded.
 */
export async function saveRecordWithGallery<R, G>(options: GallerySaveOptions<R, G>): Promise<void> {
  const record = await options.saveRecord();
  if (options.isCurrent()) {
    options.onRecordSaved(record);
  }

  const result = await uploadGallerySlots(
    options.slots,
    (file) => options.uploadFile(record, file),
    options.describeError,
  );

  if (options.isCurrent()) {
    options.onUploadsFinished(record, result);
    return;
  }

  const notice = galleryLeftFormFailureMessage(options.moduleLabel, options.title, result);
  if (notice !== null) {
    options.notifyLeftForm(notice);
  }
}
