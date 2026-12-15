import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import SectionTitle from '../components/SectionTitle';
import Card from '../components/Card';
import AccessibleSlider, { SliderHeader } from '../components/AccessibleSlider';
import Testimonial from '../components/Testimonial';
import { useAccommodations } from '../hooks/useAccommodations';
import { useDestinations } from '../hooks/useDestinations';
import { storageUrl } from '../utils/storageUrl';
import { createSliderSettings } from '../utils/sliderSettings';
import {
  Map,
  MapPin,
  Compass,
  Utensils,
  Camera,
  ChevronRight,
  Bus,
  Bed,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useReviews } from '../hooks/useReview';
import dateFormatter from '../utils/dateFormatter';
import { usePhotoSpots } from '../hooks/usePhotoSpots';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useSiteSettings } from '../hooks/useSiteSettings';
import {
  resolveHomeSectionTitle,
  resolveTransportCta,
} from '../utils/siteSettingsHelpers';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Map, MapPin, Utensils, Camera, Compass, Bus, Bed,
};

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function formatAccommodationPrice(accommodation: { minPrice: number; maxPrice: number }): string {
  if (accommodation.minPrice === accommodation.maxPrice) {
    return formatRupiah(accommodation.minPrice);
  }
  return `${formatRupiah(accommodation.minPrice)} - ${formatRupiah(accommodation.maxPrice)}`;
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

// Header row of the Home sections with a slider: heading on the left, then the slider
// controls and the "Lihat Semua" link on the right.
const HOME_SLIDER_HEADER_CLASS = 'items-end mb-12';

function SeeAllLink({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="text-primary hover:text-primary-dark font-medium flex items-center transition-colors duration-200"
    >
      Lihat Semua
      <ChevronRight className="ml-1 h-5 w-5" />
    </Link>
  );
}

const Home: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [isIntroVisible, setIsIntroVisible] = useState(prefersReducedMotion);
  const introSectionRef = useRef<HTMLElement | null>(null);

  const {
    settings,
    isLoading: isLoadingSettings,
    error: settingsError,
    reload: reloadSettings,
  } = useSiteSettings();

  const hero = settings['home.hero'];
  const intro = settings['home.intro'];
  const titles = settings['home.section_titles'];
  const featuresSetting = settings['home.features'];
  const resolvedTransportCta = resolveTransportCta(settings['home.transport_cta']);
  const features = useMemo(() => {
    if (!featuresSetting || !Array.isArray(featuresSetting) || featuresSetting.length === 0) {
      return [];
    }
    return featuresSetting.map((f) => {
      const Icon = (f.icon ? ICON_MAP[f.icon] : undefined) ?? Map;
      return { icon: Icon, title: f.title ?? '', body: f.body ?? '' };
    });
  }, [featuresSetting]);

  const { destinations, isLoading: isLoadingDestinations, error: destinationsError } =
    useDestinations({ params: { perPage: 6 } });

  const { accommodations, isLoading: isLoadingAccommodations, error: accommodationsError } =
    useAccommodations({ params: { perPage: 6 } });

  const { reviews, isLoading: isLoadingReviews, error: reviewsError } = useReviews({
    params: { perPage: 4 },
  });

  const { photoSpots, isLoading: isLoadingPhotoSpots, error: photoSpotsError } =
    usePhotoSpots({ params: { perPage: 3 } });

  const isIntroMounted = !isLoadingSettings && !settingsError && Boolean(hero) && Boolean(intro);
  const showIntro = isIntroVisible || prefersReducedMotion;

  useEffect(() => {
    if (!isIntroMounted || isIntroVisible) {
      return;
    }

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      setIsIntroVisible(true);
      return;
    }

    const target = introSectionRef.current;
    if (!target) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsIntroVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isIntroMounted, isIntroVisible, prefersReducedMotion]);

  const displayedDestinations = destinations.slice(0, 6);
  const displayedAccommodations = accommodations.slice(0, 6);
  const featuredReviews = reviews?.slice(0, 4) ?? [];

  const destinationSliderSettings = createSliderSettings(displayedDestinations.length, 3);
  const accommodationSliderSettings = createSliderSettings(displayedAccommodations.length, 3);
  const testimonialSliderSettings = createSliderSettings(featuredReviews.length, 2);

  const destinationsHeading = (
    <SectionTitle
      noBottomMargin
      title={resolveHomeSectionTitle(titles, 'destinations')}
      subtitle="Jelajahi tempat-tempat menarik di Temajuk"
    />
  );
  const accommodationsHeading = (
    <SectionTitle
      noBottomMargin
      title={resolveHomeSectionTitle(titles, 'accommodations')}
      subtitle="Temukan penginapan nyaman untuk liburan Anda"
    />
  );
  const testimonialsHeading = (
    <SectionTitle
      noBottomMargin
      title={resolveHomeSectionTitle(titles, 'testimonials')}
      subtitle="Apa kata mereka tentang pengalaman di Temajuk"
    />
  );

  if (isLoadingSettings) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex flex-col items-center justify-center py-24 px-4"
      >
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-600 text-lg">Memuat beranda...</p>
      </div>
    );
  }

  if (settingsError) {
    return (
      <div
        role="alert"
        className="min-h-screen flex flex-col items-center justify-center py-24 px-4 text-center"
      >
        <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mb-6">
          <AlertCircle className="h-12 w-12 text-red-500" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2 font-heading">
          Gagal memuat beranda
        </h2>
        <p className="text-gray-600 max-w-md mb-6">{settingsError}</p>
        <button
          type="button"
          onClick={() => {
            void reloadSettings();
          }}
          className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-colors duration-200"
        >
          <RefreshCw className="mr-2 h-5 w-5" />
          Coba Lagi
        </button>
      </div>
    );
  }

  if (!hero) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center py-24 px-4">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
          <Compass className="h-12 w-12 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2 font-heading">
          Konten beranda belum tersedia
        </h2>
        <p className="text-gray-500 text-center max-w-md">
          Pengaturan beranda belum dikonfigurasi oleh admin. Silakan kembali lagi nanti.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Hero
        title={hero.title}
        subtitle={hero.subtitle}
        imageUrl={storageUrl(hero.image)}
        buttonText={hero.button_text}
        buttonLink={hero.button_link}
      />

      {intro && (
        <section ref={introSectionRef} className="py-16 bg-white overflow-x-clip">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div
                className={`transition-all duration-1000 ease-out transform motion-reduce:transition-none motion-reduce:translate-x-0 ${
                  showIntro ? 'translate-x-0 opacity-100' : '-translate-x-10 opacity-0'
                }`}
              >
                <h2 className="text-3xl md:text-4xl font-bold text-gray-800 mb-4 font-heading">
                  {intro.title}
                </h2>
                <p className="text-gray-600 mb-6 text-lg">{intro.body}</p>
                <Link
                  to="/destinasi"
                  className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-all duration-300 transform hover:scale-105 motion-reduce:hover:scale-100"
                >
                  Lihat Destinasi
                  <ChevronRight className="ml-2 h-5 w-5" />
                </Link>
              </div>
              <div
                className={`transition-all duration-1000 ease-out transform motion-reduce:transition-none motion-reduce:translate-x-0 ${
                  showIntro ? 'translate-x-0 opacity-100' : 'translate-x-10 opacity-0'
                } delay-300`}
              >
                <img
                  src={storageUrl(intro.image)}
                  alt="Temajuk"
                  loading="lazy"
                  className="rounded-lg shadow-lg w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {features.length > 0 && (
        <section className="py-16 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionTitle
              title={resolveHomeSectionTitle(titles, 'features')}
              subtitle="Temajuk menawarkan berbagai keunikan dan pengalaman wisata yang menarik"
              center
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mt-12">
              {features.map((feature, index) => (
                <div
                  key={`${feature.title}-${index}`}
                  className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 text-center"
                >
                  <div className="bg-primary inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 mx-auto">
                    <feature.icon className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">{feature.title}</h3>
                  <p className="text-gray-600">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {!isLoadingDestinations && !destinationsError && displayedDestinations.length > 0 ? (
            <AccessibleSlider
              label={resolveHomeSectionTitle(titles, 'destinations')}
              settings={destinationSliderSettings}
              className="destination-slider"
              heading={destinationsHeading}
              headerAction={<SeeAllLink to="/destinasi" />}
              headerClassName={HOME_SLIDER_HEADER_CLASS}
            >
              {displayedDestinations.map((destination) => (
                <div key={destination.id} className="px-2">
                  <Card
                    id={destination.id}
                    title={destination.title}
                    description={destination.description}
                    imageUrl={storageUrl(destination.image)}
                    link="/destinasi"
                    category={destination.category}
                    price={destination.price}
                  />
                </div>
              ))}
            </AccessibleSlider>
          ) : (
            <SliderHeader
              heading={destinationsHeading}
              action={<SeeAllLink to="/destinasi" />}
              className={HOME_SLIDER_HEADER_CLASS}
            />
          )}

          {isLoadingDestinations && (
            <div className="text-center py-8">
              <p className="text-gray-500">Memuat destinasi...</p>
            </div>
          )}

          {!isLoadingDestinations && destinationsError && (
            <div className="text-center py-8">
              <p className="text-red-600">{destinationsError}</p>
            </div>
          )}

          {!isLoadingDestinations && !destinationsError && displayedDestinations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                Belum ada destinasi wisata yang terdaftar
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                Destinasi wisata di Temajuk belum tersedia saat ini. Silakan kembali lagi nanti!
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {!isLoadingAccommodations && !accommodationsError && displayedAccommodations.length > 0 ? (
            <AccessibleSlider
              label={resolveHomeSectionTitle(titles, 'accommodations')}
              settings={accommodationSliderSettings}
              className="accommodation-slider"
              heading={accommodationsHeading}
              headerAction={<SeeAllLink to="/akomodasi" />}
              headerClassName={HOME_SLIDER_HEADER_CLASS}
            >
              {displayedAccommodations.map((accommodation) => (
                <div key={accommodation.id} className="px-2">
                  <Card
                    id={accommodation.id}
                    title={accommodation.title}
                    description={accommodation.description}
                    imageUrl={storageUrl(accommodation.image)}
                    link="/akomodasi"
                    category={capitalize(accommodation.category)}
                    price={formatAccommodationPrice(accommodation)}
                  />
                </div>
              ))}
            </AccessibleSlider>
          ) : (
            <SliderHeader
              heading={accommodationsHeading}
              action={<SeeAllLink to="/akomodasi" />}
              className={HOME_SLIDER_HEADER_CLASS}
            />
          )}

          {isLoadingAccommodations && (
            <div className="text-center py-8">
              <p className="text-gray-500">Memuat akomodasi...</p>
            </div>
          )}

          {!isLoadingAccommodations && accommodationsError && (
            <div className="text-center py-8">
              <p className="text-red-600">{accommodationsError}</p>
            </div>
          )}

          {!isLoadingAccommodations && !accommodationsError && displayedAccommodations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                Belum ada data akomodasi yang terdaftar
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                Akomodasi di Temajuk belum tersedia saat ini. Silakan kembali lagi nanti!
              </p>
            </div>
          )}
        </div>
      </section>

      {resolvedTransportCta && (
        <section className="py-16 bg-primary">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="text-white">
                {resolvedTransportCta.title && (
                  <h2 className="text-3xl md:text-4xl font-bold mb-4 font-heading">
                    {resolvedTransportCta.title}
                  </h2>
                )}
                {resolvedTransportCta.body && (
                  <p className="text-gray-100 mb-6 text-lg">
                    {resolvedTransportCta.body}
                  </p>
                )}
                {resolvedTransportCta.buttonText && resolvedTransportCta.buttonLink && (
                  <Link
                    to={resolvedTransportCta.buttonLink}
                    className="inline-flex items-center bg-white hover:bg-gray-100 text-primary font-medium px-6 py-3 rounded-md shadow transition-all duration-300 transform hover:scale-105 motion-reduce:hover:scale-100"
                  >
                    <Compass className="mr-2 h-5 w-5" />
                    {resolvedTransportCta.buttonText}
                  </Link>
                )}
              </div>
              {resolvedTransportCta.image && (
                <div className="hidden md:block">
                  <img
                    src={storageUrl(resolvedTransportCta.image)}
                    alt="Transportasi Temajuk"
                    loading="lazy"
                    className="rounded-lg shadow-lg w-full h-auto object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-end gap-4 mb-12">
            <SectionTitle
              noBottomMargin
              title={resolveHomeSectionTitle(titles, 'photo_spots')}
              subtitle="Abadikan momen liburan Anda di lokasi-lokasi menarik"
            />
            <Link
              to="/foto"
              className="text-primary hover:text-primary-dark font-medium flex items-center transition-colors duration-200"
            >
              Lihat Semua
              <ChevronRight className="ml-1 h-5 w-5" />
            </Link>
          </div>

          {isLoadingPhotoSpots && (
            <div className="text-center py-8">
              <p className="text-gray-500">Memuat spot foto...</p>
            </div>
          )}

          {!isLoadingPhotoSpots && photoSpotsError && (
            <div className="text-center py-8">
              <p className="text-red-600">{photoSpotsError}</p>
            </div>
          )}

          {!isLoadingPhotoSpots && !photoSpotsError && photoSpots.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {photoSpots.map((spot) => (
                <Card
                  key={spot.slug}
                  id={spot.slug}
                  title={spot.title}
                  description={spot.description}
                  imageUrl={storageUrl(spot.image)}
                  link="/foto"
                  category={spot.category}
                />
              ))}
            </div>
          )}

          {!isLoadingPhotoSpots && !photoSpotsError && photoSpots.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Camera className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                Belum ada spot foto yang terdaftar
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                Spot foto di Temajuk belum tersedia saat ini. Silakan kembali lagi nanti!
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {!isLoadingReviews && !reviewsError && featuredReviews.length > 0 ? (
            <AccessibleSlider
              label={resolveHomeSectionTitle(titles, 'testimonials')}
              settings={testimonialSliderSettings}
              className="testimonial-slider"
              heading={testimonialsHeading}
              headerAction={<SeeAllLink to="/ulasan" />}
              headerClassName={HOME_SLIDER_HEADER_CLASS}
            >
              {featuredReviews.map((review) => (
                <div key={`${review.id}-div`} className="px-2 my-6">
                  <Testimonial
                    name={review.name}
                    date={dateFormatter(review.created_at)}
                    rating={review.rating}
                    text={review.text}
                    destination={review.destination}
                  />
                </div>
              ))}
            </AccessibleSlider>
          ) : (
            <SliderHeader
              heading={testimonialsHeading}
              action={<SeeAllLink to="/ulasan" />}
              className={HOME_SLIDER_HEADER_CLASS}
            />
          )}

          {isLoadingReviews && (
            <div className="text-center py-8">
              <p className="text-gray-500">Memuat ulasan...</p>
            </div>
          )}

          {!isLoadingReviews && reviewsError && (
            <div className="text-center py-8">
              <p className="text-red-600">{reviewsError}</p>
            </div>
          )}

          {!isLoadingReviews && !reviewsError && featuredReviews.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                Tidak ada data ulasan
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                Ulasan wisata di Temajuk belum tersedia saat ini. Silakan kembali lagi nanti!
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Home;
