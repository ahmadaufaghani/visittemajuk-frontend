import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Camera, Clock, CornerDownRight, MapPin, RotateCcw } from 'lucide-react';
import { useAuth } from '../contexts/authContextValue';
import { getPhotoSpot } from '../services/photoSpotsApi';
import { storageUrl } from '../utils/storageUrl';
import { createGallerySliderSettings, GALLERY_SLIDER_HEADER_CLASS } from '../utils/sliderSettings';
import AccessibleSlider from '../components/AccessibleSlider';
import { toGoogleMapsEmbedUrl } from '../utils/locationMapUrl';
import {
  photoSpotLoadFromData,
  photoSpotLoadFromError,
  type PhotoSpotLoadState,
} from '../utils/photoSpotLoad';

const PhotoSpotDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [load, setLoad] = useState<PhotoSpotLoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const user = useAuth();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    let isActive = true;

    if (!id) {
      setLoad({ status: 'not-found' });
      return () => {
        isActive = false;
      };
    }

    setLoad({ status: 'loading' });

    getPhotoSpot(id)
      .then((data: unknown) => {
        if (isActive) {
          setLoad(photoSpotLoadFromData(data));
        }
      })
      .catch((error: unknown) => {
        if (isActive) {
          setLoad(photoSpotLoadFromError(error));
        }
      });

    return () => {
      isActive = false;
    };
  }, [id, reloadKey]);

  const photoSpot = load.status === 'loaded' ? load.photoSpot : null;
  // A stored value outside the embed contract falls back to the location search link.
  const locationMapSrc = toGoogleMapsEmbedUrl(photoSpot?.location_map);

  const galleryImages = photoSpot
    ? photoSpot.photo_spot_galleries.length > 0
      ? photoSpot.photo_spot_galleries.map((gallery) => gallery.image)
      : [photoSpot.image]
    : [];

  const sliderSettings = createGallerySliderSettings(galleryImages.length);

  if (load.status === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-gray-600 text-lg">Memuat spot foto...</p>
      </div>
    );
  }

  const backToListLink = (
    <Link
      to="/foto"
      className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-colors duration-300"
    >
      <ArrowLeft className="mr-2 h-5 w-5" />
      Kembali ke Daftar Spot Foto
    </Link>
  );

  if (load.status === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Spot foto belum dapat dimuat</h2>
          <p className="text-gray-600 mb-6">
            Terjadi gangguan saat memuat spot foto. Periksa koneksi Anda, lalu coba lagi.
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
            {backToListLink}
          </div>
        </div>
      </div>
    );
  }

  if (!photoSpot) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Spot foto tidak ditemukan</h2>
          <p className="text-gray-600 mb-6">Maaf, spot foto yang Anda cari tidak ditemukan.</p>
          {backToListLink}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20">
      {/* Hero Image */}
      <div
        className="w-full h-[50vh] bg-cover bg-center relative"
        style={{ backgroundImage: `url(${storageUrl(photoSpot.image)})` }}
      >
        <div className="absolute inset-0 bg-black bg-opacity-40"></div>
        <div className="absolute bottom-0 left-0 w-full p-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <span className="bg-accent text-primary-dark font-medium px-3 py-1 rounded-full text-sm">
              {photoSpot.category}
            </span>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mt-2 font-heading">
              {photoSpot.title}
            </h1>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row gap-8">
          {/* Main Content */}
          <div className="md:w-2/3 min-w-0">
            <div className="bg-white p-6 rounded-lg shadow-md mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Tentang {photoSpot.title}</h2>
              <p className="text-gray-600 mb-6 text-lg leading-relaxed">
                {photoSpot.full_description}
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <div className="flex items-center bg-gray-100 px-4 py-2 rounded-md">
                  <MapPin className="h-5 w-5 text-primary mr-2" />
                  <span className="text-gray-700">{photoSpot.location}</span>
                </div>
                <div className="flex items-center bg-gray-100 px-4 py-2 rounded-md">
                  <Clock className="h-5 w-5 text-primary mr-2" />
                  <span className="text-gray-700">Waktu Terbaik: {photoSpot.bestHour}</span>
                </div>
              </div>

              {photoSpot.tips.length > 0 && (
                <>
                  <h3 className="text-xl font-semibold text-gray-800 mb-3">Tips Fotografi</h3>
                  <ul className="list-none mb-6">
                    {photoSpot.tips.map((tip, index) => (
                      <li key={index} className="flex mb-2">
                        <CornerDownRight className="h-5 w-5 text-primary mr-2 flex-shrink-0 mt-1" />
                        <span className="text-gray-600">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            {/* Gallery */}
            <div className="bg-white p-6 rounded-lg shadow-md">
              <AccessibleSlider
                label={`Galeri ${photoSpot.title}`}
                settings={sliderSettings}
                className="gallery-slider mb-6"
                heading={<h2 className="text-2xl font-bold text-gray-800">Galeri</h2>}
                headerClassName={GALLERY_SLIDER_HEADER_CLASS}
              >
                {galleryImages.map((image, index) => (
                  <div key={index} className="p-1">
                    <img
                      src={storageUrl(image)}
                      alt={`${photoSpot.title} - Gambar ${index + 1}`}
                      loading="lazy"
                      className="w-full h-64 md:h-96 object-cover rounded-lg"
                    />
                  </div>
                ))}
              </AccessibleSlider>
            </div>
          </div>

          {/* Sidebar */}
          <div className="md:w-1/3">
            <div className="bg-white p-6 rounded-lg shadow-md sticky top-24">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Lokasi</h3>
              <div className="aspect-video bg-gray-200 rounded-lg mb-6 overflow-hidden">
                {locationMapSrc ? (
                  <iframe
                    src={locationMapSrc}
                    className="h-full w-full"
                    style={{ border: 0 }}
                    allowFullScreen={true}
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                    referrerPolicy="strict-origin-when-cross-origin"
                    title={`${photoSpot.title} map`}
                  />
                ) : (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(photoSpot.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-full w-full items-center justify-center bg-gray-200 text-gray-700"
                  >
                    Lihat di Google Maps
                  </a>
                )}
              </div>


              <h3 className="text-xl font-semibold text-gray-800 mb-4">Atraksi Terdekat</h3>
              <div className="border-t border-gray-200 pt-4 mb-6">
                <ul className="space-y-2">
                  {photoSpot.nearestAttraction.map((attraction, index) => (
                    <li key={index} className="flex items-start">
                      <Camera className="h-5 w-5 text-primary mr-2 mt-1" />
                      <span className="text-gray-700">{attraction}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="mb-3">
                  <span className="font-medium text-gray-700">Kategori:</span>
                  <span className="ml-2 text-gray-600">{photoSpot.category}</span>
                </div>
                <div className="mb-3">
                  <span className="font-medium text-gray-700">Waktu Terbaik:</span>
                  <span className="ml-2 text-gray-600">{photoSpot.bestHour}</span>
                </div>
              </div>

              <div className="mt-6">
                <Link
                  to={user?.user?.role === 'admin' ? '/admin/photo-spots' : '/foto'}
                  className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow w-full justify-center transition-colors duration-300"
                >
                  <ArrowLeft className="mr-2 h-5 w-5" />
                  {user?.user?.role === 'admin' ? 'Kembali ke Daftar Spot Foto' : 'Kembali ke Spot Foto'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhotoSpotDetail;