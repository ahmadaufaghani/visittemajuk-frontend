/**
 * Adds `image` to an update request only when the admin picked a new file.
 * A stored path is never sent back: the API keeps the current image when the
 * field is absent and rejects text in its place.
 */
export function appendImageFile(formBody: FormData, image: File | string | null | undefined): void {
  if (image instanceof File) {
    formBody.append('image', image);
  }
}
