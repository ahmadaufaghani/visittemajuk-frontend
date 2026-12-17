export interface PartnerLogo {
  readonly id: string;
  readonly alt: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export const PARTNER_LOGOS: readonly PartnerLogo[] = [
  {
    id: 'telkom',
    alt: 'Telkom University',
    src: '/images/partners/logo-telkom.webp',
    width: 98,
    height: 120,
  },
  {
    id: 'icats',
    alt: 'i-CATS University College',
    src: '/images/partners/logo-icats.webp',
    width: 204,
    height: 120,
  },
  {
    id: 'poltesa',
    alt: 'Politeknik Negeri Sambas',
    src: '/images/partners/logo-poltesa.webp',
    width: 123,
    height: 120,
  },
  {
    id: 'upb',
    alt: 'Universitas Panca Bhakti',
    src: '/images/partners/logo-upb.webp',
    width: 124,
    height: 120,
  },
  {
    id: 'iccs',
    alt: 'ICCS — International Collaborative Community Service',
    src: '/images/partners/logo-iccs.webp',
    width: 382,
    height: 120,
  },
];
