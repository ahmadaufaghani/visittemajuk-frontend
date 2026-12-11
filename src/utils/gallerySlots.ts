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
