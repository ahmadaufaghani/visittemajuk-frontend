/** Reviews page filtered to one destination, read by the `destination` query parameter. */
export const destinationReviewsPath = (slug: string): string =>
  `/ulasan?destination=${encodeURIComponent(slug)}`;
