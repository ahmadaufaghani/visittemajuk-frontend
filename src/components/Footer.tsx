import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Instagram, Facebook, Twitter, Youtube, Music2, AtSign } from 'lucide-react';
import { useFooterSocials } from '../hooks/useFooterSocials';
import { useSiteSettings } from '../hooks/useSiteSettings';
import { toSafeHttpUrl } from '../utils/safeHttpUrl';
import { toMailtoHref, toTelHref } from '../utils/contactLinks';
import { PARTNER_LOGOS } from '../data/partnerLogos';

const FALLBACK_TAGLINE = 'Jelajahi keindahan alam Temajuk, destinasi wisata eksotis di ujung barat laut Kalimantan.';
const FALLBACK_BRAND_TEXT = 'Visit Temajuk';
const FALLBACK_ADDRESS = 'Temajuk, Kecamatan Paloh, Kabupaten Sambas, Kalimantan Barat, Indonesia';
const FALLBACK_PHONE = '+62 8123 4567 890';
const FALLBACK_EMAIL = 'info@visittemajuk.id';

const platformIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
  youtube: Youtube,
  tiktok: Music2,
  threads: AtSign,
  other: AtSign,
};

const QuickLinks = [
  { to: '/', label: 'Beranda' },
  { to: '/destinasi', label: 'Destinasi' },
  { to: '/akomodasi', label: 'Akomodasi' },
  { to: '/transportasi', label: 'Transportasi' },
  { to: '/kuliner', label: 'Kuliner' },
  { to: '/foto', label: 'Spot Foto' },
  { to: '/ulasan', label: 'Ulasan' },
];

const Footer: React.FC = () => {
  const { socials, isLoading: isLoadingSocials } = useFooterSocials();
  const { settings } = useSiteSettings();
  const brand = settings['footer.brand'];
  const contact = settings['footer.contact'];

  const tagline = brand?.tagline?.trim() || FALLBACK_TAGLINE;
  const brandText = brand?.brand_text?.trim() || FALLBACK_BRAND_TEXT;
  const address = contact?.address?.trim() || FALLBACK_ADDRESS;
  const phone = contact?.phone?.trim() || FALLBACK_PHONE;
  const email = contact?.email?.trim() || FALLBACK_EMAIL;
  const phoneHref = toTelHref(phone);
  const emailHref = toMailtoHref(email);
  const safeSocials = socials.flatMap((social) => {
    const safeUrl = toSafeHttpUrl(social.url);
    return safeUrl ? [{ ...social, safeUrl }] : [];
  });

  return (
    <footer className="bg-primary text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-3">
            <div className="flex items-center mb-4">
              <MapPin className="h-6 w-6 shrink-0 text-accent" />
              <span className="ml-2 text-xl font-bold text-white font-heading">
                {brandText}
              </span>
            </div>
            <p className="text-green-50">{tagline}</p>

            {!isLoadingSocials && safeSocials.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-4">
                {safeSocials.map((social) => {
                  const Icon = platformIcons[social.platform] ?? AtSign;
                  return (
                    <a
                      key={social.id}
                      href={social.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label || social.platform}
                      className="text-green-50 hover:text-accent transition-colors duration-200"
                    >
                      <Icon className="h-6 w-6" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-lg font-semibold mb-4 text-white">Tautan Cepat</h3>
            <ul className="space-y-2">
              {QuickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-green-50 hover:text-white hover:underline transition-colors duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-lg font-semibold mb-4 text-white">Kontak Kami</h3>
            <div className="space-y-3">
              <div className="flex items-start">
                <MapPin className="h-5 w-5 shrink-0 text-accent mr-2 mt-1" />
                <p className="text-green-50">{address}</p>
              </div>
              <div className="flex items-center">
                <Phone className="h-5 w-5 shrink-0 text-accent mr-2" />
                {phoneHref ? (
                  <a
                    href={phoneHref}
                    className="text-green-50 hover:text-white hover:underline transition-colors duration-200"
                  >
                    {phone}
                  </a>
                ) : (
                  <p className="text-green-50">{phone}</p>
                )}
              </div>
              <div className="flex items-center">
                <Mail className="h-5 w-5 shrink-0 text-accent mr-2" />
                {emailHref ? (
                  <a
                    href={emailHref}
                    className="min-w-0 break-all text-green-50 hover:text-white hover:underline transition-colors duration-200"
                  >
                    {email}
                  </a>
                ) : (
                  <p className="min-w-0 break-all text-green-50">{email}</p>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-lg font-semibold mb-4 text-white">ICCS Collaborated Program</h3>
            <ul className="flex flex-wrap items-center gap-2.5">
              {PARTNER_LOGOS.map((logo) => (
                <li
                  key={logo.id}
                  className="inline-flex items-center justify-center rounded-lg bg-white/95 px-2.5 py-1.5 shadow-sm"
                >
                  <img
                    src={logo.src}
                    alt={logo.alt}
                    width={logo.width}
                    height={logo.height}
                    loading="lazy"
                    decoding="async"
                    className="h-8 sm:h-9 w-auto max-w-[144px] object-contain"
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/20 mt-8 pt-8 text-center text-green-50">
          <p>&copy; {new Date().getFullYear()} {brandText}. Hak Cipta Dilindungi.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;