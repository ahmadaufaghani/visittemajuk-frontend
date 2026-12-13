import type { Banner } from '../types/banner';
import { SHORT_TEXT_MAX_LENGTH, type FieldErrors } from './contentFieldLimits.ts';
import { appendImageFile } from './imageFormField.ts';
import { validateSiteImageFile } from './siteSettingsHelpers.ts';

export const REVIEWS_BANNER_MENU = 'ulasan';

export const REVIEWS_BANNER_FALLBACK = {
  title: 'Ulasan Pengunjung',
  subtitle: 'Apa yang mereka katakan tentang pengalaman mereka di Temajuk',
} as const;

export const BANNER_FIELD_ORDER = ['title', 'image', 'description'] as const;
export type BannerField = (typeof BANNER_FIELD_ORDER)[number];

export interface BannerDisplayFallback {
  title: string;
  subtitle: string;
}

export interface BannerDisplay {
  title: string;
  subtitle: string;
  imagePath: string | null;
}

export interface BannerFormBaseline {
  title: string;
  description: string;
}

export interface BannerFormValues {
  title: string;
  description: string;
  imageFile: Pick<File, 'type' | 'size'> | null;
  hasExistingImage: boolean;
}

export interface SaveBannerInput {
  title: string;
  description: string;
  menu: string;
  image?: File | null;
}

export function resolveBannerDisplay(
  banner: Banner | null | undefined,
  fallback: BannerDisplayFallback,
): BannerDisplay {
  const title = banner?.title?.trim() || fallback.title;
  const subtitle = banner?.description?.trim() || fallback.subtitle;
  const imagePath = banner?.image?.trim() ? banner.image : null;

  return { title, subtitle, imagePath };
}

export function isHashAnchorLink(href: string): boolean {
  return href.length > 1 && href.startsWith('#');
}

export function formatCssBackgroundUrl(url: string | null | undefined): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) {
    return undefined;
  }

  const escaped = trimmed.replace(/["\\]/g, '\\$&');
  return `url("${escaped}")`;
}

export function isBannerFormDirty(
  baseline: BannerFormBaseline,
  current: { title: string; description: string; imageFile: File | null },
): boolean {
  return (
    current.imageFile !== null ||
    current.title !== baseline.title ||
    current.description !== baseline.description
  );
}

function multipartLength(value: string): number {
  const normalized = value.trim().replace(/\r\n|\r|\n/g, '\r\n');
  return [...normalized].length;
}

function bannerTextError(label: string, value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return `${label} wajib diisi.`;
  }

  const length = multipartLength(trimmed);
  if (length <= SHORT_TEXT_MAX_LENGTH) {
    return undefined;
  }

  const lineBreakNote = /[\r\n]/.test(trimmed) ? ', setiap baris baru dihitung 2' : '';
  return `${label} tidak boleh lebih dari ${SHORT_TEXT_MAX_LENGTH} karakter (saat ini ${length}${lineBreakNote}).`;
}

export function bannerFormErrors(values: BannerFormValues): FieldErrors {
  const errors: FieldErrors = {};

  const titleError = bannerTextError('Judul banner', values.title);
  if (titleError) {
    errors.title = titleError;
  }

  if (values.imageFile) {
    const fileError = validateSiteImageFile(values.imageFile);
    if (fileError) {
      errors.image = fileError;
    }
  } else if (!values.hasExistingImage) {
    errors.image = 'Gambar banner wajib diunggah.';
  }

  const descriptionError = bannerTextError('Deskripsi banner', values.description);
  if (descriptionError) {
    errors.description = descriptionError;
  }

  return errors;
}

function isBannerField(key: string): key is BannerField {
  return (BANNER_FIELD_ORDER as readonly string[]).includes(key);
}

function nonBlankMessages(value: unknown): string[] {
  return (Array.isArray(value) ? value : [value])
    .filter((message): message is string => typeof message === 'string')
    .map((message) => message.trim())
    .filter((message) => message !== '');
}

export function splitBannerValidationErrors(errors: unknown): {
  fieldErrors: FieldErrors;
  otherMessages: string[];
} {
  const fieldErrors: FieldErrors = {};
  const otherMessages: string[] = [];

  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) {
    return { fieldErrors, otherMessages };
  }

  for (const [key, value] of Object.entries(errors)) {
    const messages = nonBlankMessages(value);
    if (isBannerField(key) && messages.length > 0) {
      fieldErrors[key] = messages[0];
    } else {
      otherMessages.push(...messages);
    }
  }

  return { fieldErrors, otherMessages };
}

export function buildBannerFormData(payload: SaveBannerInput): FormData {
  const formData = new FormData();
  formData.append('title', payload.title.trim());
  formData.append('description', payload.description.trim());
  formData.append('menu', payload.menu);
  appendImageFile(formData, payload.image);
  return formData;
}
