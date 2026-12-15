import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { getDestination } from '../services/destinationsApi';
import {
  destinationLoadFromError,
  destinationLoadFromData,
  type DestinationLoadState,
} from '../utils/destinationLoad';
import { storageUrl } from '../utils/storageUrl';
import { createGallerySliderSettings, GALLERY_SLIDER_HEADER_CLASS } from '../utils/sliderSettings';
import AccessibleSlider from '../components/AccessibleSlider';
import { toLocationMapLink } from '../utils/locationMapUrl';
import { destinationReviewsPath } from '../utils/destinationLinks';
import DetailHero from '../components/DetailHero';
import {
  MapPin,
  Clock,
  Ticket,
  CornerDownRight,
  ArrowLeft,
  RotateCcw,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';

const DestinationDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const isFromAdmin = (location.state as { fromAdmin?: boolean } | null)?.fromAdmin ?? false;

  const [load, setLoad] = useState<DestinationLoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  const backTo = isFromAdmin ? '/admin/destinations' : '/destinasi';
  const backLabel = isFromAdmin ? 'Kembali ke Kelola Destinasi' : 'Kembali ke Daftar Destinasi';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  useEffect(() => {
    let isActive = true;

    if (!slug) {
      setLoad({ status: 'not-found' });
      return () => {
        isActive = false;
      };
    }

    setLoad({ status: 'loading' });

    getDestination(slug)
      .then((data) => {
        if (isActive) {
          setLoad(destinationLoadFromData(data));
        }
      })
      .catch((error: unknown) => {
        if (isActive) {
          setLoad(destinationLoadFromError(error));
        }
      });

    return () => {
      isActive = false;
    };
  }, [slug, reloadKey]);

  const destination = load.status === 'loaded' ? load.destination : null;
  // A stored value outside the link contract is shown as a missing map.
  const locationMapHref = toLocationMapLink(destination?.locationMap);

  const sliderSettings = createGallerySliderSettings(destination?.galleries.length ?? 0);

  if (load.status === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-600 text-lg">Memuat destinasi...</p>
      </div>
    );
  }

  const backLink = (
    <Link
      to={backTo}
      className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-colors duration-300"
    >
      <ArrowLeft className="mr-2 h-5 w-5" />
      {backLabel}
    </Link>
  );

  if (load.status === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Destinasi belum dapat dimuat</h2>
          <p className="text-gray-600 mb-6">
            Terjadi gangguan saat memuat destinasi. Periksa koneksi Anda, lalu coba lagi.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="inline-flex items-center border border-primary text-primary hover:bg-primary hover:text-white font-medium px-6 py-3 rounded-md transition-colors duration-300"
            >
              <RotateCcw className="mr-2 h-5 w-5" />
              Coba Lagi
            </button>
            {backLink}
          </div>
        </div>
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Destinasi tidak ditemukan</h2>
          <p className="text-gray-600 mb-6">Destinasi yang Anda cari tidak ditemukan.</p>
          {backLink}
        </div>
      </div>
    );
  }

  const { galleries, facilities, activities, tips } = destination;

  // pt-16 matches the transparent Navbar's height at the top of the page.
  return (
    <div className="min-h-screen pt-16">
      <DetailHero
        imageUrl={storageUrl(destination.image)}
        category={destination.category}
        title={destination.title}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link
          to={backTo}
          className="inline-flex items-center text-primary hover:text-primary-dark font-medium mb-6 transition-colors duration-300"
        >
          <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" />
          {backLabel}
        </Link>

        <div className="flex flex-col md:flex-row gap-8">
          <div className="md:w-2/3 min-w-0">
            <div className="bg-white p-6 rounded-lg shadow-md mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Tentang {destination.title}</h2>
              <p className="text-gray-600 mb-6 text-lg leading-relaxed whitespace-pre-line">
                {destination.fullDescription}
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <div className="flex items-center bg-gray-100 px-4 py-2 rounded-md">
                  <MapPin className="h-5 w-5 text-primary mr-2" aria-hidden="true" />
                  <span className="sr-only">Lokasi: </span>
                  <span className="text-gray-700">{destination.location}</span>
                </div>
                <div className="flex items-center bg-gray-100 px-4 py-2 rounded-md">
                  <Clock className="h-5 w-5 text-primary mr-2" aria-hidden="true" />
                  <span className="sr-only">Jam buka: </span>
                  <span className="text-gray-700">{destination.openHours}</span>
                </div>
                <div className="flex items-center bg-gray-100 px-4 py-2 rounded-md">
                  <Ticket className="h-5 w-5 text-primary mr-2" aria-hidden="true" />
                  <span className="sr-only">Harga tiket: </span>
                  <span className="text-gray-700">{destination.price}</span>
                </div>
              </div>

              {facilities.length > 0 && (
                <>
                  <h3 className="text-xl font-semibold text-gray-800 mb-3">Fasilitas</h3>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {facilities.map((facility, index) => (
                      <span
                        key={index}
                        className="bg-primary bg-opacity-10 text-primary-dark px-3 py-1 rounded-full text-sm"
                      >
                        {facility}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {activities.length > 0 && (
                <>
                  <h3 className="text-xl font-semibold text-gray-800 mb-3">Aktivitas</h3>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {activities.map((activity, index) => (
                      <span
                        key={index}
                        className="bg-accent bg-opacity-20 text-primary-dark px-3 py-1 rounded-full text-sm"
                      >
                        {activity}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {tips.length > 0 && (
                <>
                  <h3 className="text-xl font-semibold text-gray-800 mb-3">Tips Kunjungan</h3>
                  <ul className="list-none mb-6">
                    {tips.map((tip, index) => (
                      <li key={index} className="flex mb-2">
                        <CornerDownRight className="h-5 w-5 text-primary mr-2 flex-shrink-0 mt-1" aria-hidden="true" />
                        <span className="text-gray-600">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md">
              {galleries.length > 0 ? (
                <AccessibleSlider
                  label={`Galeri ${destination.title}`}
                  settings={sliderSettings}
                  className="gallery-slider mb-6"
                  heading={<h2 className="text-2xl font-bold text-gray-800">Galeri</h2>}
                  headerClassName={GALLERY_SLIDER_HEADER_CLASS}
                >
                  {galleries.map((gallery, index) => (
                    <div key={gallery.id} className="p-1">
                      <img
                        src={storageUrl(gallery.image)}
                        alt={`${destination.title} - Gambar ${index + 1}`}
                        loading="lazy"
                        className="w-full h-64 md:h-96 object-cover rounded-lg"
                      />
                    </div>
                  ))}
                </AccessibleSlider>
              ) : (
                <>
                  <h2 className="text-2xl font-bold text-gray-800 mb-4">Galeri</h2>
                  <p className="text-gray-500">Galeri belum tersedia.</p>
                </>
              )}
            </div>
          </div>

          <div className="md:w-1/3">
            <div className="bg-white p-6 rounded-lg shadow-md sticky top-24">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Lokasi</h3>
              {locationMapHref ? (
                <a
                  href={locationMapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-colors duration-300"
                >
                  <ExternalLink className="mr-2 h-5 w-5" aria-hidden="true" />
                  Buka di Google Maps
                  <span className="sr-only"> (membuka tab baru)</span>
                </a>
              ) : (
                <p className="flex items-center text-gray-500">
                  <MapPin className="h-5 w-5 mr-2" aria-hidden="true" />
                  Peta belum tersedia
                </p>
              )}

              <Link
                to={destinationReviewsPath(destination.id)}
                className="mt-6 inline-flex items-center text-primary hover:text-primary-dark font-medium transition-colors duration-300"
              >
                <MessageSquare className="mr-2 h-5 w-5" aria-hidden="true" />
                Lihat ulasan destinasi ini
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DestinationDetail;
