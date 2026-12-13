export interface SiteHero {
  title?: string | null;
  subtitle?: string | null;
  image?: string;
  button_text?: string | null;
  button_link?: string | null;
}

export interface SiteIntro {
  title?: string | null;
  body?: string | null;
  image?: string;
}

export interface SiteFeature {
  title?: string | null;
  body?: string | null;
  icon?: string | null;
}

export interface SiteTransportCta {
  title?: string | null;
  body?: string | null;
  image?: string;
  button_text?: string | null;
  button_link?: string | null;
}

export interface SiteSectionTitles {
  destinations?: string | null;
  accommodations?: string | null;
  photo_spots?: string | null;
  testimonials?: string | null;
  transport_cta?: string | null;
  features?: string | null;
  newsletter?: string | null;
}

export interface FooterBrand {
  tagline?: string | null;
  brand_text?: string | null;
}

export interface FooterContact {
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface SiteSettingsMap {
  'home.hero'?: SiteHero;
  'home.intro'?: SiteIntro;
  'home.section_titles'?: SiteSectionTitles;
  'home.features'?: SiteFeature[];
  'home.transport_cta'?: SiteTransportCta;
  'footer.brand'?: FooterBrand;
  'footer.contact'?: FooterContact;
}

export type SiteSettingKey = keyof SiteSettingsMap;