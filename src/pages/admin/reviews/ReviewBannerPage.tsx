import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../contexts/authContextValue';
import { useUnsavedChanges } from '../../../contexts/unsavedChangesContextValue';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { getBannerByMenu } from '../../../services/bannersApi';
import type { Banner } from '../../../types/banner';
import BannerForm from '../../../components/admin/BannerForm';
import { REVIEWS_BANNER_MENU } from '../../../utils/bannerHelpers';

type LoadStatus = 'loading' | 'loaded' | 'error';

const ReviewBannerPage: React.FC = () => {
  const { token } = useAuth();
  const { hasUnsavedChanges, setHasUnsavedChanges } = useUnsavedChanges();
  const handleApiError = useApiErrorHandler();
  const handleApiErrorRef = useRef(handleApiError);

  useEffect(() => {
    handleApiErrorRef.current = handleApiError;
  }, [handleApiError]);

  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [banner, setBanner] = useState<Banner | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    return () => {
      setHasUnsavedChanges(false);
    };
  }, [setHasUnsavedChanges]);

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  useEffect(() => {
    let isActive = true;
    setLoadStatus('loading');

    const loadBanner = async () => {
      try {
        const result = await getBannerByMenu(REVIEWS_BANNER_MENU);
        if (!isActive) return;

        setBanner(result);
        setLoadStatus('loaded');
      } catch (caught) {
        if (!isActive) return;

        handleApiErrorRef.current(caught);
        setLoadStatus('error');
      }
    };

    void loadBanner();

    return () => {
      isActive = false;
    };
  }, [reloadKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Banner Halaman Ulasan</h1>
          <p className="text-sm text-gray-600 mt-1">
            Atur judul, deskripsi, dan gambar pembuka yang tampil di bagian atas halaman Ulasan.
          </p>
        </div>
        <a
          href="/ulasan"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-md transition-colors w-fit"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>Lihat Halaman Ulasan</span>
        </a>
      </div>

      {loadStatus === 'loading' && (
        <div
          role="status"
          className="bg-white rounded-lg shadow-sm p-12 flex flex-col items-center justify-center gap-3"
        >
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          <p className="text-sm text-gray-600">Memuat data banner ulasan...</p>
        </div>
      )}

      {loadStatus === 'error' && (
        <div
          role="alert"
          className="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center space-y-4"
        >
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-gray-800">
              Gagal memuat data banner ulasan
            </h2>
            <p className="text-sm text-gray-600 max-w-md mx-auto">
              Data banner belum bisa dimuat. Muat ulang dulu sebelum menyimpan agar tidak menimpa data yang sudah ada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] bg-primary hover:bg-primary-dark text-white font-medium px-5 py-2.5 rounded-md transition-colors duration-200"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      )}

      {loadStatus === 'loaded' && (
        <div className="bg-white rounded-lg shadow-sm p-6 space-y-6">
          {!banner && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
              <p className="text-sm text-blue-800">
                Banner Ulasan belum diatur. Saat ini halaman Ulasan menampilkan judul, deskripsi, dan gambar bawaan sampai Banner pertama disimpan di sini.
              </p>
            </div>
          )}

          <BannerForm
            menu={REVIEWS_BANNER_MENU}
            menuLabel="Ulasan"
            banner={banner}
            token={token}
            idPrefix="review-banner"
            onSaved={(saved) => {
              setBanner(saved);
              setHasUnsavedChanges(false);
            }}
            onDirtyChange={setHasUnsavedChanges}
          />
        </div>
      )}
    </div>
  );
};

export default ReviewBannerPage;
