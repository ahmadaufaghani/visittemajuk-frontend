import type { SiteSectionTitles, SiteTransportCta } from '../types/siteSettings';

export type SiteSettingsTabKey = 'home' | 'footer';

export const DEFAULT_HOME_SECTION_TITLES = {
  features: 'Kenapa Harus Mengunjungi Temajuk?',
  destinations: 'Destinasi Populer',
  accommodations: 'Akomodasi Terbaik',
  photo_spots: 'Spot Foto Instagramable',
  testimonials: 'Ulasan Pengunjung',
} as const;

export type HomeSectionTitleKey = keyof typeof DEFAULT_HOME_SECTION_TITLES;

export const MAPPED_SETTINGS_FIELD_KEY_LIST = [
  'home.hero.title',
  'home.hero.subtitle',
  'home.hero.button_text',
  'home.hero.button_link',
  'home.hero.image',
  'home.intro.title',
  'home.intro.body',
  'home.intro.image',
  'home.section_titles.features',
  'home.section_titles.destinations',
  'home.section_titles.accommodations',
  'home.section_titles.photo_spots',
  'home.section_titles.testimonials',
  'home.transport_cta.title',
  'home.transport_cta.body',
  'home.transport_cta.button_text',
  'home.transport_cta.button_link',
  'home.transport_cta.image',
  'footer.brand.brand_text',
  'footer.brand.tagline',
  'footer.contact.address',
  'footer.contact.phone',
  'footer.contact.email',
] as const;

export type SettingsFieldKey = (typeof MAPPED_SETTINGS_FIELD_KEY_LIST)[number];

export const MAPPED_SETTINGS_FIELD_KEYS: ReadonlySet<string> = new Set(
  MAPPED_SETTINGS_FIELD_KEY_LIST,
);

export const MAPPED_SOCIAL_FIELD_KEY_LIST = [
  'platform',
  'label',
  'url',
  'order',
] as const;

export type SocialFieldKey = (typeof MAPPED_SOCIAL_FIELD_KEY_LIST)[number];

export const MAPPED_SOCIAL_FIELD_KEYS: ReadonlySet<string> = new Set(
  MAPPED_SOCIAL_FIELD_KEY_LIST,
);

export interface ResolvedTransportCta {
  title: string | null;
  body: string | null;
  buttonText: string | null;
  buttonLink: string | null;
  image: string | null;
}

export interface UnmappedValidationError {
  key: string;
  message: string;
}

export type SectionTitleFormValues = Record<HomeSectionTitleKey, string>;

export function toNullableText(value: string): string | null {
  return value.trim() || null;
}

export function resolveHomeSectionTitle(
  titles: SiteSectionTitles | undefined,
  key: HomeSectionTitleKey,
): string {
  const trimmed = titles?.[key]?.trim();
  return trimmed ? trimmed : DEFAULT_HOME_SECTION_TITLES[key];
}

export function resolveTransportCta(
  cta: SiteTransportCta | undefined,
): ResolvedTransportCta | null {
  if (!cta) {
    return null;
  }

  const title = cta.title?.trim() || null;
  const body = cta.body?.trim() || null;
  const buttonText = cta.button_text?.trim() || null;
  const buttonLink = cta.button_link?.trim() || null;
  const hasButton = Boolean(buttonText && buttonLink);

  if (!title && !body && !hasButton) {
    return null;
  }

  return {
    title,
    body,
    buttonText: hasButton ? buttonText : null,
    buttonLink: hasButton ? buttonLink : null,
    image: cta.image?.trim() || null,
  };
}

export function normalizeValidationErrors(
  errors: Record<string, string[]> | undefined,
): Record<string, string[]> {
  if (!errors) {
    return {};
  }

  const normalized: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(errors)) {
    if (!Array.isArray(messages)) {
      continue;
    }
    const cleaned = messages
      .map((msg) => (typeof msg === 'string' ? msg.trim() : ''))
      .filter((msg) => msg.length > 0);
    if (cleaned.length > 0) {
      normalized[key] = cleaned;
    }
  }

  return normalized;
}

export function removeValidationErrorKey(
  errors: Record<string, string[]>,
  fieldKey: string,
): Record<string, string[]> {
  if (!(fieldKey in errors)) {
    return errors;
  }
  const next = { ...errors };
  delete next[fieldKey];
  return next;
}

export function removeValidationErrorPrefix(
  errors: Record<string, string[]>,
  prefix: string,
): Record<string, string[]> {
  const matchingKeys = Object.keys(errors).filter(
    (key) => key === prefix || key.startsWith(`${prefix}.`),
  );
  if (matchingKeys.length === 0) {
    return errors;
  }
  const next = { ...errors };
  matchingKeys.forEach((key) => {
    delete next[key];
  });
  return next;
}

export function partitionValidationErrors(
  errors: Record<string, string[]>,
  mappedKeys: ReadonlySet<string>,
): {
  mapped: Record<string, string[]>;
  unmapped: UnmappedValidationError[];
} {
  const mapped: Record<string, string[]> = {};
  const unmapped: UnmappedValidationError[] = [];

  for (const [key, messages] of Object.entries(errors)) {
    if (mappedKeys.has(key)) {
      mapped[key] = messages;
    } else {
      for (const message of messages) {
        unmapped.push({ key, message });
      }
    }
  }

  return { mapped, unmapped };
}

export function classifySettingsErrorTabs(
  errors: Record<string, string[]>,
): { hasHomeError: boolean; hasFooterError: boolean } {
  let hasHomeError = false;
  let hasFooterError = false;

  for (const key of Object.keys(errors)) {
    if (key === 'home' || key.startsWith('home.')) {
      hasHomeError = true;
    } else if (key === 'footer' || key.startsWith('footer.')) {
      hasFooterError = true;
    }
  }

  return { hasHomeError, hasFooterError };
}

export function resolveErrorTabTarget(
  currentTab: SiteSettingsTabKey,
  errors: Record<string, string[]>,
): SiteSettingsTabKey {
  const { hasHomeError, hasFooterError } = classifySettingsErrorTabs(errors);

  if (hasHomeError && !hasFooterError) {
    return 'home';
  }
  if (hasFooterError && !hasHomeError) {
    return 'footer';
  }
  return currentTab;
}

export function buildSectionTitlesPayload(
  existing: SiteSectionTitles | undefined,
  values: SectionTitleFormValues,
): SiteSectionTitles {
  return {
    ...(existing ?? {}),
    features: toNullableText(values.features),
    destinations: toNullableText(values.destinations),
    accommodations: toNullableText(values.accommodations),
    photo_spots: toNullableText(values.photo_spots),
    testimonials: toNullableText(values.testimonials),
  };
}
