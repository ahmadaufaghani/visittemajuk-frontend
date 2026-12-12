// Avatar initial for a reviewer: the first code point of the trimmed name,
// uppercased. Iterating the string by code point keeps an emoji whole instead
// of returning half of its surrogate pair.
export function nameInitial(name: string): string {
  const [first] = name.trim();
  return first === undefined ? '?' : first.toUpperCase();
}
