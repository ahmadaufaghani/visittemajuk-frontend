// Field limits shared with the backend's FormRequests, which follow the column sizes:
// VARCHAR(255) by default, `photo_spots.full_description` VARCHAR(896),
// `additionalinformations.description` VARCHAR(512), `reviews.text` VARCHAR(512), unsigned INT prices (room type prices
// use the same range), and a signed INT room type capacity. The forms
// check the payload they are about to send, so an over-limit value (including one loaded
// from an older record) gets a field message before any request and is never cut.

import type { RoomTypePayload } from '../types/accommodation';

export const SHORT_TEXT_MAX_LENGTH = 255;
export const PHOTO_SPOT_FULL_DESCRIPTION_MAX_LENGTH = 896;
export const ADDITIONAL_INFORMATION_DESCRIPTION_MAX_LENGTH = 512;
export const REVIEW_NAME_MAX_LENGTH = SHORT_TEXT_MAX_LENGTH;
export const REVIEW_TEXT_MAX_LENGTH = 512;
export const PRICE_MAX = 4294967295;
export const CAPACITY_MAX = 2147483647;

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

const WHOLE_NUMBER_PATTERN = /^(0|[1-9][0-9]*)$/;

/** 4294967295 as 4.294.967.295. */
function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * The whole number in an input, or an error message. Empty stays empty: it is not zero.
 * Like the API's `integer` rule, it refuses a sign, a decimal point, `e` notation and a leading zero.
 */
function parseWholeNumber(label: string, value: string, min: number, max: number): number | string {
  const trimmed = value.trim();
  if (trimmed === '') return `${label} wajib diisi.`;

  const number = WHOLE_NUMBER_PATTERN.test(trimmed) ? Number(trimmed) : NaN;
  if (!(number >= min)) {
    return `${label} harus berupa bilangan bulat ${min} atau lebih, tanpa titik, koma, atau tanda.`;
  }
  if (number > max) return `${label} tidak boleh lebih dari ${groupDigits(max)}.`;
  return number;
}

function parsePrice(label: string, value: string): number | string {
  return parseWholeNumber(label, value, 0, PRICE_MAX);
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

export interface AccommodationFormValues {
  title: string;
  category: string;
  contacs: string;
  location: string;
  description: string;
  fullDescription: string;
  /** A new file is picked, or the record already has an image. */
  hasImage: boolean;
  minPrice: string;
  maxPrice: string;
  siteUrl: string;
  roomTypes: readonly RoomTypePayload[];
}

function requiredError(label: string, value: string): string | undefined {
  return value.trim() === '' ? `${label} wajib diisi.` : undefined;
}

/** An absolute http(s) URL. The API's `url` rule also refuses schemes such as `mailto:`. */
function isWebUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function errorOf(parsed: number | string): string | undefined {
  return typeof parsed === 'string' ? parsed : undefined;
}

/**
 * Every check the accommodation form runs before it sends a request, in place of the browser's
 * own validation. Room type messages are keyed by row, like the API: `roomTypes.0.price`.
 * The location map is checked by `locationMapEmbedError`.
 */
export function accommodationFormErrors(values: AccommodationFormValues): FieldErrors {
  const siteUrl = values.siteUrl.trim();
  const errors = collect({
    title: requiredError('Nama akomodasi', values.title),
    category: values.category.trim() === '' ? 'Kategori wajib dipilih.' : undefined,
    contacs: requiredError('Nomor kontak', values.contacs),
    location: requiredError('Alamat', values.location),
    image: values.hasImage ? undefined : 'Gambar utama wajib diunggah.',
    description: requiredError('Deskripsi singkat', values.description),
    fullDescription: requiredError('Deskripsi lengkap', values.fullDescription),
  });
  const limitErrors = accommodationFieldErrors(values);
  if (limitErrors.siteUrl === undefined && siteUrl !== '' && !isWebUrl(siteUrl)) {
    limitErrors.siteUrl = 'URL website harus berupa URL yang valid.';
  }

  const roomErrors = values.roomTypes.map((room, index) =>
    collect({
      [`roomTypes.${index}.name`]:
        requiredError('Nama tipe kamar', room.name) ??
        lengthError('Nama tipe kamar', room.name, SHORT_TEXT_MAX_LENGTH, 'multipart'),
      [`roomTypes.${index}.price`]: errorOf(parsePrice('Harga tipe kamar', room.price)),
      [`roomTypes.${index}.capacity`]: errorOf(
        parseWholeNumber('Kapasitas tipe kamar', room.capacity, 1, CAPACITY_MAX)
      ),
      [`roomTypes.${index}.description`]: requiredError('Deskripsi tipe kamar', room.description),
    })
  );

  return Object.assign(errors, limitErrors, ...roomErrors);
}

/** The accommodation form's fields in page order, for `focusFirstInvalid`. */
export function accommodationFieldOrder(roomTypeCount: number): string[] {
  const roomFields = Array.from({ length: roomTypeCount }, (_, index) =>
    ['name', 'price', 'capacity', 'description'].map((field) => `roomTypes.${index}.${field}`)
  );

  return [
    'title',
    'category',
    'minPrice',
    'maxPrice',
    'contacs',
    'siteUrl',
    'location',
    'location_map',
    'image',
    'description',
    'fullDescription',
    ...roomFields.flat(),
  ];
}

/**
 * The room type price as the form shows and sends it. The API sends `"650000.00"`, but only
 * whole numbers are accepted back, so zero cents are dropped. Other cents stay, and the form
 * check asks the admin to fix them.
 */
export function roomTypePriceFromApi(price: string): string {
  return price.replace(/^(\d+)\.00$/, '$1');
}

/**
 * The messages left after row `removedIndex` of a list is removed: that row's messages go, and
 * the rows below it move up one, so each message stays with its row.
 */
export function shiftRowErrors(errors: FieldErrors, list: string, removedIndex: number): FieldErrors {
  const rowKey = new RegExp(`^${list}\\.(\\d+)\\.(.+)$`);
  const shifted: FieldErrors = {};

  for (const [field, message] of Object.entries(errors)) {
    const match = rowKey.exec(field);
    const row = match ? Number(match[1]) : -1;
    if (!match || row < removedIndex) shifted[field] = message;
    else if (row > removedIndex) shifted[`${list}.${row - 1}.${match[2]}`] = message;
  }

  return shifted;
}

export interface ReviewFormValues {
  name: string;
  destination_slug: string;
  rating: number | undefined;
  text: string;
}

/** The review form's fields in page order. The keys are the API's, so 422 messages land on them too. */
export const REVIEW_FIELD_ORDER = ['name', 'destination_slug', 'rating', 'text'] as const;

export type ReviewField = (typeof REVIEW_FIELD_ORDER)[number];

/** Every check the public review form runs before it sends the JSON body. */
export function reviewFieldErrors(values: ReviewFormValues): FieldErrors {
  const { rating } = values;

  return collect({
    name:
      requiredError('Nama', values.name) ??
      lengthError('Nama', values.name, REVIEW_NAME_MAX_LENGTH, 'json'),
    destination_slug: values.destination_slug === '' ? 'Pilih destinasi.' : undefined,
    rating:
      rating !== undefined && Number.isInteger(rating) && rating >= 1 && rating <= 5
        ? undefined
        : 'Pilih rating.',
    text:
      requiredError('Ulasan', values.text) ??
      lengthError('Ulasan', values.text, REVIEW_TEXT_MAX_LENGTH, 'json'),
  });
}

function nonBlankMessages(value: unknown): string[] {
  return (Array.isArray(value) ? value : [value]).filter(
    (message): message is string => typeof message === 'string' && message.trim() !== ''
  );
}

/**
 * A 422 body's `errors` split for the review form: the first message of each form field, and
 * every message of any other key, in body order.
 */
export function reviewValidationErrors(errors: unknown): {
  fieldErrors: FieldErrors;
  otherMessages: string[];
} {
  const fieldErrors: FieldErrors = {};
  const otherMessages: string[] = [];
  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) {
    return { fieldErrors, otherMessages };
  }

  const fields: readonly string[] = REVIEW_FIELD_ORDER;
  for (const [key, value] of Object.entries(errors)) {
    const messages = nonBlankMessages(value);
    if (!fields.includes(key)) otherMessages.push(...messages);
    else if (messages.length > 0) fieldErrors[key] = messages[0];
  }

  return { fieldErrors, otherMessages };
}
