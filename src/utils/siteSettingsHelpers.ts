import type {
  SiteFeature,
  SiteSectionTitles,
  SiteSettingsMap,
  SiteTransportCta,
} from '../types/siteSettings';
import type { FooterSocialPlatform } from '../types/footerSocial';

export const SITE_SETTINGS_TABS = ['home', 'footer'] as const;

export type SiteSettingsTabKey = (typeof SITE_SETTINGS_TABS)[number];

export function getNextSettingsTab(
  currentTab: SiteSettingsTabKey,
  key: string,
): SiteSettingsTabKey | null {
  const currentIndex = SITE_SETTINGS_TABS.indexOf(currentTab);
  if (currentIndex === -1) {
    return null;
  }

  switch (key) {
    case 'ArrowRight':
      return SITE_SETTINGS_TABS[(currentIndex + 1) % SITE_SETTINGS_TABS.length];
    case 'ArrowLeft':
      return SITE_SETTINGS_TABS[
        (currentIndex - 1 + SITE_SETTINGS_TABS.length) % SITE_SETTINGS_TABS.length
      ];
    case 'Home':
      return SITE_SETTINGS_TABS[0];
    case 'End':
      return SITE_SETTINGS_TABS[SITE_SETTINGS_TABS.length - 1];
    default:
      return null;
  }
}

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

export const MAX_IMAGE_BYTES = 1024 * 1024;

export const ALLOWED_IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/webp',
]);

export const FEATURE_ICON_LABELS: Readonly<Record<string, string>> = {
  Map: 'Peta',
  MapPin: 'Lokasi',
  Utensils: 'Kuliner',
  Camera: 'Kamera',
  Compass: 'Kompas',
  Bus: 'Transportasi',
  Bed: 'Penginapan',
};

export const SOCIAL_PLATFORM_LABELS: Readonly<Record<FooterSocialPlatform, string>> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  twitter: 'Twitter / X',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  threads: 'Threads',
  other: 'Lainnya',
};

export function getFeatureIconLabel(iconName: string): string {
  if (Object.prototype.hasOwnProperty.call(FEATURE_ICON_LABELS, iconName)) {
    return FEATURE_ICON_LABELS[iconName];
  }
  return iconName;
}

export function getSocialPlatformLabel(platform: string): string {
  if (Object.prototype.hasOwnProperty.call(SOCIAL_PLATFORM_LABELS, platform)) {
    return SOCIAL_PLATFORM_LABELS[platform as FooterSocialPlatform];
  }
  return platform;
}

export interface NormalizedSiteFeature {
  title: string;
  body: string;
  icon: string;
}

export interface SiteSettingsSnapshot {
  heroTitle: string;
  heroSubtitle: string;
  heroButtonText: string;
  heroButtonLink: string;
  introTitle: string;
  introBody: string;
  sectionTitles: SectionTitleFormValues;
  features: NormalizedSiteFeature[];
  ctaTitle: string;
  ctaBody: string;
  ctaButtonText: string;
  ctaButtonLink: string;
  brandText: string;
  brandTagline: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
}

export interface SiteSettingsFormSnapshotInput
  extends Omit<SiteSettingsSnapshot, 'features'> {
  features: readonly SiteFeature[];
}

function normalizeSnapshotText(value: string | null | undefined): string {
  return value ?? '';
}

function normalizeFeatureItem(feature: SiteFeature): NormalizedSiteFeature {
  return {
    title: normalizeSnapshotText(feature.title),
    body: normalizeSnapshotText(feature.body),
    icon: normalizeSnapshotText(feature.icon),
  };
}

export function buildSettingsSnapshotFromSettings(
  settings: SiteSettingsMap,
): SiteSettingsSnapshot {
  const hero = settings['home.hero'];
  const intro = settings['home.intro'];
  const titles = settings['home.section_titles'];
  const cta = settings['home.transport_cta'];
  const brand = settings['footer.brand'];
  const contact = settings['footer.contact'];

  return {
    heroTitle: normalizeSnapshotText(hero?.title),
    heroSubtitle: normalizeSnapshotText(hero?.subtitle),
    heroButtonText: normalizeSnapshotText(hero?.button_text),
    heroButtonLink: normalizeSnapshotText(hero?.button_link),
    introTitle: normalizeSnapshotText(intro?.title),
    introBody: normalizeSnapshotText(intro?.body),
    sectionTitles: {
      features: normalizeSnapshotText(titles?.features),
      destinations: normalizeSnapshotText(titles?.destinations),
      accommodations: normalizeSnapshotText(titles?.accommodations),
      photo_spots: normalizeSnapshotText(titles?.photo_spots),
      testimonials: normalizeSnapshotText(titles?.testimonials),
    },
    features: (settings['home.features'] ?? []).map(normalizeFeatureItem),
    ctaTitle: normalizeSnapshotText(cta?.title),
    ctaBody: normalizeSnapshotText(cta?.body),
    ctaButtonText: normalizeSnapshotText(cta?.button_text),
    ctaButtonLink: normalizeSnapshotText(cta?.button_link),
    brandText: normalizeSnapshotText(brand?.brand_text),
    brandTagline: normalizeSnapshotText(brand?.tagline),
    contactAddress: normalizeSnapshotText(contact?.address),
    contactPhone: normalizeSnapshotText(contact?.phone),
    contactEmail: normalizeSnapshotText(contact?.email),
  };
}

export function buildSettingsSnapshotFromForm(
  values: SiteSettingsFormSnapshotInput,
): SiteSettingsSnapshot {
  return {
    heroTitle: normalizeSnapshotText(values.heroTitle),
    heroSubtitle: normalizeSnapshotText(values.heroSubtitle),
    heroButtonText: normalizeSnapshotText(values.heroButtonText),
    heroButtonLink: normalizeSnapshotText(values.heroButtonLink),
    introTitle: normalizeSnapshotText(values.introTitle),
    introBody: normalizeSnapshotText(values.introBody),
    sectionTitles: {
      features: normalizeSnapshotText(values.sectionTitles.features),
      destinations: normalizeSnapshotText(values.sectionTitles.destinations),
      accommodations: normalizeSnapshotText(values.sectionTitles.accommodations),
      photo_spots: normalizeSnapshotText(values.sectionTitles.photo_spots),
      testimonials: normalizeSnapshotText(values.sectionTitles.testimonials),
    },
    features: values.features.map(normalizeFeatureItem),
    ctaTitle: normalizeSnapshotText(values.ctaTitle),
    ctaBody: normalizeSnapshotText(values.ctaBody),
    ctaButtonText: normalizeSnapshotText(values.ctaButtonText),
    ctaButtonLink: normalizeSnapshotText(values.ctaButtonLink),
    brandText: normalizeSnapshotText(values.brandText),
    brandTagline: normalizeSnapshotText(values.brandTagline),
    contactAddress: normalizeSnapshotText(values.contactAddress),
    contactPhone: normalizeSnapshotText(values.contactPhone),
    contactEmail: normalizeSnapshotText(values.contactEmail),
  };
}

const SCALAR_SNAPSHOT_KEYS = [
  'heroTitle',
  'heroSubtitle',
  'heroButtonText',
  'heroButtonLink',
  'introTitle',
  'introBody',
  'ctaTitle',
  'ctaBody',
  'ctaButtonText',
  'ctaButtonLink',
  'brandText',
  'brandTagline',
  'contactAddress',
  'contactPhone',
  'contactEmail',
] as const;

const SECTION_TITLE_KEYS: readonly HomeSectionTitleKey[] = [
  'features',
  'destinations',
  'accommodations',
  'photo_spots',
  'testimonials',
];

export function isSiteSettingsDirty(
  baseline: SiteSettingsSnapshot | null,
  current: SiteSettingsSnapshot,
  hasPendingImages: boolean,
): boolean {
  if (!baseline) {
    return false;
  }
  if (hasPendingImages) {
    return true;
  }

  for (const key of SCALAR_SNAPSHOT_KEYS) {
    if (baseline[key] !== current[key]) {
      return true;
    }
  }

  for (const key of SECTION_TITLE_KEYS) {
    if (baseline.sectionTitles[key] !== current.sectionTitles[key]) {
      return true;
    }
  }

  if (baseline.features.length !== current.features.length) {
    return true;
  }

  for (let i = 0; i < baseline.features.length; i += 1) {
    const baseItem = baseline.features[i];
    const currItem = current.features[i];
    if (
      baseItem.title !== currItem.title ||
      baseItem.body !== currItem.body ||
      baseItem.icon !== currItem.icon
    ) {
      return true;
    }
  }

  return false;
}

const EMAIL_LOCAL_PART_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const EMAIL_DOMAIN_LABEL_REGEX = /^[a-zA-Z0-9-]+$/;

export function isValidEmailFormat(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 255 || /\s/.test(trimmed)) {
    return false;
  }

  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return false;
  }

  const [local, domain] = parts;
  if (!local || !domain || local.length > 64) {
    return false;
  }
  if (
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !EMAIL_LOCAL_PART_REGEX.test(local)
  ) {
    return false;
  }

  const domainLabels = domain.split('.');
  if (domainLabels.length < 2) {
    return false;
  }

  return domainLabels.every(
    (label) =>
      EMAIL_DOMAIN_LABEL_REGEX.test(label) &&
      !label.startsWith('-') &&
      !label.endsWith('-'),
  );
}

export function validateSiteSettingsClient(values: {
  contactEmail: string;
}): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const trimmedEmail = values.contactEmail.trim();

  if (trimmedEmail && !isValidEmailFormat(trimmedEmail)) {
    errors['footer.contact.email'] = ['Format alamat email tidak valid.'];
  }

  return errors;
}

export function validateSiteImageFile(
  file: Pick<File, 'type' | 'size'>,
): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'Format gambar harus JPG, JPEG, atau WebP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ukuran gambar maksimal 1 MB.';
  }
  return null;
}

export function reorderListItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
