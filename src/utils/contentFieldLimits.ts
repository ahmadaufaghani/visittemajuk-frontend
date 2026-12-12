// Field limits shared with the backend's FormRequests, which follow the column sizes:
// VARCHAR(255) by default, `photo_spots.full_description` VARCHAR(896),
// `additionalinformations.description` VARCHAR(512), and unsigned INT prices. The forms
// check the payload they are about to send, so an over-limit value (including one loaded
// from an older record) gets a field message before any request and is never cut.

export const SHORT_TEXT_MAX_LENGTH = 255;
export const PHOTO_SPOT_FULL_DESCRIPTION_MAX_LENGTH = 896;
export const ADDITIONAL_INFORMATION_DESCRIPTION_MAX_LENGTH = 512;
export const PRICE_MAX = 4294967295;

export const ADDITIONAL_INFORMATION_TYPES: readonly string[] = ['paragraph', 'list'];
export const TRANSPORTATION_DIFFICULTIES: readonly string[] = ['Mudah', 'Sedang', 'Sulit'];

export type FieldErrors = Partial<Record<string, string>>;

/**
 * How a value reaches the API. Multipart bodies carry every line break as CRLF, so a
 * textarea line break counts as two characters there; JSON keeps it as one.
 */
type Encoding = 'multipart' | 'json';

/** The length the API's `max` rule sees: trimmed, in code points. */
function submittedLength(value: string, encoding: Encoding): number {
  const trimmed = value.trim();
  const sent = encoding === 'multipart' ? trimmed.replace(/\r\n|\r|\n/g, '\r\n') : trimmed;
  return [...sent].length;
}

function lengthError(
  label: string,
  value: string,
  max: number,
  encoding: Encoding
): string | undefined {
  const length = submittedLength(value, encoding);
  if (length <= max) return undefined;

  const lineBreakNote =
    encoding === 'multipart' && /[\r\n]/.test(value.trim()) ? ', setiap baris baru dihitung 2' : '';
  return `${label} tidak boleh lebih dari ${max} karakter (saat ini ${length}${lineBreakNote}).`;
}

function collect(entries: Record<string, string | undefined>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, message] of Object.entries(entries)) {
    if (message !== undefined) errors[field] = message;
  }
  return errors;
}

/** True when a select holds a stored value that is not one of its choices. */
export function isUnsupportedChoice(value: string, choices: readonly string[]): boolean {
  return value !== '' && !choices.includes(value);
}

/** The same messages wrapped in lists, the shape of API validation errors. */
export function fieldErrorLists(errors: FieldErrors): Record<string, string[]> {
  const lists: Record<string, string[]> = {};
  for (const [field, message] of Object.entries(errors)) {
    if (message !== undefined) lists[field] = [message];
  }
  return lists;
}

export function photoSpotFieldErrors(values: {
  description: string;
  full_description: string;
  location: string;
}): FieldErrors {
  return collect({
    description: lengthError('Deskripsi singkat', values.description, SHORT_TEXT_MAX_LENGTH, 'multipart'),
    full_description: lengthError(
      'Deskripsi lengkap',
      values.full_description,
      PHOTO_SPOT_FULL_DESCRIPTION_MAX_LENGTH,
      'multipart'
    ),
    location: lengthError('Alamat', values.location, SHORT_TEXT_MAX_LENGTH, 'multipart'),
  });
}

/** The `description` sent for additional information: the paragraph, or the list rows joined by newlines. */
export function additionalInformationDescription(
  type: string,
  description: string,
  list: readonly string[]
): string {
  return type === 'paragraph' ? description : list.filter((val) => val !== ' ').join('\n');
}

export function additionalInformationFieldErrors(payload: {
  type: string;
  description: string;
}): FieldErrors {
  const isList = payload.type === 'list';

  return collect({
    type: ADDITIONAL_INFORMATION_TYPES.includes(payload.type)
      ? undefined
      : 'Tipe harus Paragraf atau Daftar.',
    description: lengthError(
      isList ? 'Seluruh daftar, termasuk pemisah antarbaris,' : 'Deskripsi',
      payload.description,
      ADDITIONAL_INFORMATION_DESCRIPTION_MAX_LENGTH,
      'json'
    ),
  });
}

const PRICE_PATTERN = /^(0|[1-9][0-9]*)$/;
const PRICE_MAX_LABEL = '4.294.967.295';

/** The price as a number, or an error message. Empty stays empty: it is not zero. */
function parsePrice(label: string, value: string): number | string {
  const trimmed = value.trim();
  if (trimmed === '') return `${label} wajib diisi.`;
  if (!PRICE_PATTERN.test(trimmed)) {
    return `${label} harus berupa bilangan bulat 0 atau lebih, tanpa titik, koma, atau tanda.`;
  }

  const price = Number(trimmed);
  if (price > PRICE_MAX) return `${label} tidak boleh lebih dari ${PRICE_MAX_LABEL}.`;
  return price;
}

/** Prices are the strings typed in the number inputs, so an empty input is not read as 0. */
export function accommodationFieldErrors(values: {
  minPrice: string;
  maxPrice: string;
  siteUrl: string;
}): FieldErrors {
  const minPrice = parsePrice('Harga minimum', values.minPrice);
  const maxPrice = parsePrice('Harga maksimum', values.maxPrice);
  const isReversed =
    typeof minPrice === 'number' && typeof maxPrice === 'number' && maxPrice < minPrice;

  return collect({
    minPrice: typeof minPrice === 'string' ? minPrice : undefined,
    maxPrice:
      typeof maxPrice === 'string'
        ? maxPrice
        : isReversed
          ? 'Harga maksimum tidak boleh lebih kecil dari harga minimum.'
          : undefined,
    siteUrl: lengthError('URL website', values.siteUrl, SHORT_TEXT_MAX_LENGTH, 'multipart'),
  });
}

export function transportationFieldErrors(values: { title: string; difficulty: string }): FieldErrors {
  return collect({
    title: lengthError('Rute transportasi', values.title, SHORT_TEXT_MAX_LENGTH, 'multipart'),
    difficulty: TRANSPORTATION_DIFFICULTIES.includes(values.difficulty.trim())
      ? undefined
      : 'Tingkat kesulitan harus Mudah, Sedang, atau Sulit.',
  });
}
