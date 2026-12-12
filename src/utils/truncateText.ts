/**
 * Cuts `text` to `maxLength` characters plus `…` when it is longer, and returns
 * it whole otherwise. Counts code points, so an emoji is never split in half.
 */
export function truncateText(text: string, maxLength: number): string {
  const characters = Array.from(text);

  return characters.length > maxLength ? `${characters.slice(0, maxLength).join('')}…` : text;
}
