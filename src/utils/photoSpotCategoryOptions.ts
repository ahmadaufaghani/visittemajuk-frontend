/** Offered even when the list metadata is missing, in this order. */
export const PHOTO_SPOT_FALLBACK_CATEGORIES: readonly string[] = [
  'Pantai',
  'Alam',
  'Pegunungan',
  'Landmark',
  'Teluk',
];

/**
 * Select options for the photo spot category: the fallbacks, then the categories the API
 * reports, then any current value (such as the edited record's category) that neither list
 * has. Values are compared exactly, so spelling and case are kept; blank values are skipped.
 */
export function photoSpotCategoryOptions(
  apiCategories: readonly string[],
  ...currentValues: readonly string[]
): string[] {
  const options: string[] = [];

  for (const value of [...PHOTO_SPOT_FALLBACK_CATEGORIES, ...apiCategories, ...currentValues]) {
    if (value.trim() !== '' && !options.includes(value)) {
      options.push(value);
    }
  }

  return options;
}

/** `meta.filters.categories` of a photo spot list result, or `[]` when it is missing or malformed. */
export function photoSpotListCategories(result: unknown): string[] {
  const meta = isRecord(result) ? result.meta : undefined;
  const filters = isRecord(meta) ? meta.filters : undefined;
  const categories = isRecord(filters) ? filters.categories : undefined;

  return Array.isArray(categories)
    ? categories.filter((category): category is string => typeof category === 'string')
    : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
