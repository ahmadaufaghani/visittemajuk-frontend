import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useAuth } from '../../../contexts/authContextValue';
import { ApiError } from '../../../lib/api';
import {
  createPhotoSpot,
  createPhotoSpotGallery,
  deletePhotoSpotGallery,
  getPhotoSpot,
  getPhotoSpots,
  updatePhotoSpot,
} from '../../../services/photoSpotsApi';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import type { PhotoSpotGallery } from '../../../types/photoSpot';
import { PuffLoader } from 'react-spinners';
import toast from 'react-hot-toast';
import { storageUrl } from '../../../utils/storageUrl';
import { GOOGLE_MAPS_EMBED_EXAMPLE, locationMapEmbedError } from '../../../utils/locationMapUrl';
import { appendArrayField, editableListRows } from '../../../utils/formListFields';
import { galleryUploadErrorMessage, saveRecordWithGallery } from '../../../utils/gallerySlots';
import { useGallerySlots } from '../../../hooks/useGallerySlots';
import { photoSpotLoadFromData, photoSpotLoadFromError } from '../../../utils/photoSpotLoad';
import {
  photoSpotCategoryOptions,
  photoSpotListCategories,
} from '../../../utils/photoSpotCategoryOptions';
import { showConfirm } from '../../../utils/confirm';
import {
  PHOTO_SPOT_FULL_DESCRIPTION_MAX_LENGTH,
  SHORT_TEXT_MAX_LENGTH,
  photoSpotFieldErrors,
  type FieldErrors,
} from '../../../utils/contentFieldLimits';

const LIST_PATH = '/admin/photo-spots';

type LoadStatus = 'loading' | 'loaded' | 'not-found' | 'error';

const PhotoSpotForm: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const { token } = useAuth();
  const handleApiError = useApiErrorHandler();
  // The handler's identity follows navigate(); keep it out of the load effect's deps
  // so it cannot re-run (and reload the form) on its own.
  const handleApiErrorRef = useRef(handleApiError);
  useEffect(() => {
    handleApiErrorRef.current = handleApiError;
  }, [handleApiError]);

  const [photoSpotId, setPhotoSpotId] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [fullDescription, setFullDescription] = useState<string>('');
  const [image, setImage] = useState<File | string | null>(null);
  const [preview, setPreview] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState<string>('');
  // The loaded record's category, kept as an option even after the admin picks another one.
  const [recordCategory, setRecordCategory] = useState<string>('');
  const [listCategories, setListCategories] = useState<string[]>([]);
  const [bestHour, setBestHour] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [locationMap, setLocationMap] = useState<string>('');
  const [locationMapError, setLocationMapError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [nearestAttraction, setNearestAttraction] = useState<string[]>(['']);
  const [tips, setTips] = useState<string[]>(['']);
  const gallerySlots = useGallerySlots(id);
  const { isSaving } = gallerySlots;
  const [galleriesUpdate, setGalleriesUpdate] = useState<PhotoSpotGallery[]>([]);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>(isEdit ? 'loading' : 'loaded');
  const [reloadKey, setReloadKey] = useState(0);
  const [deletingGalleryIds, setDeletingGalleryIds] = useState<ReadonlySet<number>>(new Set());
  // Mirrors deletingGalleryIds synchronously, so a second click before the re-render is ignored.
  const deletingGalleryIdsRef = useRef<Set<number>>(new Set());

  // Only fills the category options: it never touches the selected category, and a failed
  // request leaves the fallbacks without affecting the detail load status.
  useEffect(() => {
    let isActive = true;

    getPhotoSpots({ perPage: 1 })
      .then((result) => {
        if (isActive) setListCategories(photoSpotListCategories(result));
      })
      .catch(() => {
        if (isActive) setListCategories([]);
      });

    return () => {
      isActive = false;
    };
  }, []);

  // Gallery slots live in useGallerySlots and are not touched here, so loading or reloading
  // a record keeps the files the admin has picked but not uploaded yet.
  useEffect(() => {
    // The same component serves add and edit, so a category from a previous record must not
    // carry over into the next form.
    setCategory('');
    setRecordCategory('');

    if (!isEdit || !id) {
      setLoadStatus('loaded');
      return undefined;
    }

    let isActive = true;
    setLoadStatus('loading');

    getPhotoSpot(id)
      .then((data: unknown) => {
        if (!isActive) return;

        const load = photoSpotLoadFromData(data);
        if (load.status !== 'loaded') {
          setLoadStatus('error');
          return;
        }

        const photoSpot = load.photoSpot;
        setPhotoSpotId(photoSpot.id);
        setTitle(photoSpot.title);
        setDescription(photoSpot.description);
        setFullDescription(photoSpot.full_description);
        setImage(photoSpot.image);
        setCategory(photoSpot.category);
        setRecordCategory(photoSpot.category);
        setBestHour(photoSpot.bestHour);
        setLocation(photoSpot.location);
        setLocationMap(photoSpot.location_map ?? '');
        setNearestAttraction(editableListRows(photoSpot.nearestAttraction));
        setTips(editableListRows(photoSpot.tips));
        setGalleriesUpdate(photoSpot.photo_spot_galleries);
        setLoadStatus('loaded');
      })
      .catch((err: unknown) => {
        if (!isActive) return;

        if (photoSpotLoadFromError(err).status === 'not-found') {
          setLoadStatus('not-found');
          return;
        }

        handleApiErrorRef.current(err);
        // A 401 sends the admin to the login page, so there is no error card to show.
        if (!(err instanceof ApiError && err.status === 401)) {
          setLoadStatus('error');
        }
      });

    return () => {
      isActive = false;
    };
  }, [isEdit, id, reloadKey]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const buildFormBody = (): FormData => {
    const formBody = new FormData();
    formBody.append('title', title.trim());
    formBody.append('description', description.trim());
    formBody.append('full_description', fullDescription.trim());
    if (image instanceof File) {
      formBody.append('image', image);
    }
    formBody.append('category', category.trim());
    formBody.append('bestHour', bestHour.trim());
    formBody.append('location', location.trim());
    formBody.append('location_map', locationMap.trim());
    appendArrayField(formBody, 'nearestAttraction', nearestAttraction);
    // Always send the full list: a missing `tips` key clears every saved tip.
    appendArrayField(formBody, 'tips', tips);

    return formBody;
  };

  const setGalleryDeleting = (galleryId: number, isDeleting: boolean) => {
    const next = new Set(deletingGalleryIdsRef.current);
    if (isDeleting) {
      next.add(galleryId);
    } else {
      next.delete(galleryId);
    }
    deletingGalleryIdsRef.current = next;
    setDeletingGalleryIds(next);
  };

  const deleteGallery = async (galleryId: number) => {
    if (deletingGalleryIdsRef.current.has(galleryId)) return;
    if (!token) {
      toast.error('Sesi admin tidak valid.');
      return;
    }

    setGalleryDeleting(galleryId, true);
    try {
      await deletePhotoSpotGallery(galleryId, token);
      toast.success('Galeri berhasil dihapus.');
      setGalleriesUpdate((prev) => prev.filter((item) => item.id !== galleryId));
    } catch (err) {
      handleApiError(err);
    } finally {
      setGalleryDeleting(galleryId, false);
    }
  };

  const handleDeleteGallery = (galleryId: number) => {
    if (deletingGalleryIdsRef.current.has(galleryId)) return;

    showConfirm({
      title: 'Hapus gambar galeri',
      message: 'Gambar ini akan dihapus permanen dari galeri spot foto.',
      confirmText: 'Hapus',
      onConfirm: () => {
        void deleteGallery(galleryId);
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanedNearestAttraction = nearestAttraction.map((value) => value.trim()).filter(Boolean);

    if (cleanedNearestAttraction.length === 0) {
      toast.error('Minimal isi satu atraksi terdekat.');
      return;
    }

    if (!token) {
      toast.error('Sesi admin tidak valid.');
      return;
    }
    if (isEdit && loadStatus !== 'loaded') return;

    const textErrors = photoSpotFieldErrors({
      description,
      full_description: fullDescription,
      location,
    });
    const mapError = locationMapEmbedError(locationMap);
    setFieldErrors(textErrors);
    setLocationMapError(mapError);
    // Fields in page order, so the first invalid one gets the focus.
    const firstInvalid = [
      textErrors.location && 'location',
      mapError && 'location_map',
      textErrors.description && 'description',
      textErrors.full_description && 'full_description',
    ].find(Boolean);
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    const save = gallerySlots.trackSave();
    const formBody = buildFormBody();
    // Everything below belongs to the record and mode at submit: the admin may switch the
    // form to another record before this save finishes.
    const editSlug = isEdit ? id : undefined;
    const editSpotId = photoSpotId;

    try {
      // Gallery uploads need the saved record, so they start only after the main data is
      // stored. Uploads use the numeric id; the edit route and the update request use the slug.
      await saveRecordWithGallery({
        slots: gallerySlots.slots,
        moduleLabel: 'Spot foto',
        title: title.trim(),
        isCurrent: save.isCurrent,
        saveRecord: async () => {
          if (editSlug) {
            await updatePhotoSpot(editSlug, formBody, token);
            return { id: editSpotId, createdSlug: null };
          }
          const res = await createPhotoSpot(formBody, token);
          return { id: res.id, createdSlug: res.slug };
        },
        uploadFile: (spot, file) => {
          const formGallery = new FormData();
          formGallery.append('image', file);
          formGallery.append('photo_spot_id', String(spot.id));
          return createPhotoSpotGallery(formGallery, token);
        },
        describeError: (err) => galleryUploadErrorMessage(err instanceof ApiError ? err : null),
        onRecordSaved: (spot) => {
          setPhotoSpotId(spot.id);
          gallerySlots.clearSlotErrors();
        },
        onUploadsFinished: (spot, result) => {
          if (result.failed.length === 0) {
            toast.success(editSlug ? 'Spot foto berhasil diperbarui.' : 'Spot foto berhasil ditambahkan.');
            navigate(LIST_PATH, { replace: true });
            return;
          }

          // Keep the admin on the form with the failed slots. A new spot moves to its edit
          // route, so the next save updates it instead of creating another one.
          gallerySlots.applyUploadResult(result);
          setGalleriesUpdate((prev) => [...prev, ...result.uploaded.map(({ gallery }) => gallery)]);
          toast.error(
            `Spot foto tersimpan, tetapi ${result.failed.length} gambar galeri gagal diunggah.`
          );
          if (spot.createdSlug !== null) {
            gallerySlots.keepSlotsFor(spot.createdSlug);
            navigate(`/admin/photo-spots/edit/${spot.createdSlug}`, { replace: true });
          }
        },
        notifyLeftForm: (message) => toast.error(message),
      });
    } catch (err) {
      handleApiError(err);
    } finally {
      save.finish();
    }
  };

  const clearFieldError = (field: string) =>
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const fieldErrorProps = (field: string) => ({
    id: field,
    name: field,
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? `${field}-error` : undefined,
    className: `w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${fieldErrors[field] ? 'border-red-600' : 'border-gray-300'}`,
  });

  const fieldErrorMessage = (field: string) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} className="text-sm text-red-600 mt-1">
        {fieldErrors[field]}
      </p>
    ) : null;

  const categoryOptions = photoSpotCategoryOptions(listCategories, recordCategory, category);

  const addArrayItemNearestAttraction = () => setNearestAttraction((prev) => [...prev, '']);
  const addArrayItemTips = () => setTips((prev) => [...prev, '']);
  const removeArrayItemNearestAttraction = (index: number) =>
    setNearestAttraction(nearestAttraction.filter((_, i) => i !== index));
  const removeArrayItemTips = (index: number) => setTips(tips.filter((_, i) => i !== index));

  if (loadStatus === 'not-found' || loadStatus === 'error') {
    const isNotFound = loadStatus === 'not-found';

    return (
      <div className="space-y-6">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => navigate(LIST_PATH)}
            aria-label="Kembali ke daftar spot foto"
            className="mr-4 p-2 text-gray-600 hover:text-gray-800"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg md:text-2xl font-bold text-gray-800">Edit Spot Foto</h1>
        </div>
        <div
          role="alert"
          className="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center space-y-4"
        >
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7 text-red-600" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-gray-800">
              {isNotFound ? 'Spot foto tidak ditemukan.' : 'Gagal memuat spot foto.'}
            </h2>
            <p className="text-sm text-gray-600">
              {isNotFound
                ? 'Data yang ingin diedit tidak tersedia atau sudah dihapus.'
                : 'Terjadi kesalahan saat memuat data. Periksa koneksi lalu coba lagi.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-medium px-5 py-2 rounded-md transition-colors duration-200"
              >
                <RefreshCw className="h-4 w-4" />
                Coba Lagi
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(LIST_PATH)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
            >
              Kembali ke Daftar Spot Foto
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {loadStatus === 'loaded' ? (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => navigate(LIST_PATH)}
                className="mr-4 p-2 text-gray-600 hover:text-gray-800"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-lg md:text-2xl font-bold text-gray-800">
                {isEdit ? 'Edit Spot Foto' : 'Tambah Spot Foto'}
              </h1>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Informasi Dasar</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nama Spot *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                    required
                    placeholder="cth: Sunset Point Temajuk"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Kategori *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                    required
                  >
                    <option value="">Pilih Kategori</option>
                    {categoryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Waktu Terbaik *</label>
                  <input
                    type="text"
                    value={bestHour}
                    onChange={(e) => setBestHour(e.target.value)}
                    placeholder="cth: 16.00 - 18.30 WIB"
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Gambar Utama *</label>
                  {preview || (isEdit && image) ? (
                    <img
                      src={preview ? preview : storageUrl(image as string)}
                      className="mb-4 w-40 h-28 object-cover rounded-md"
                      alt={title || 'Preview'}
                    />
                  ) : null}
                  <input
                    type="file"
                    accept="image/jpeg,image/webp"
                    onChange={(e) => {
                      const target = e.target as HTMLInputElement & { files: FileList };
                      const file = target.files[0];
                      setImage(file);
                      const objectUrl = URL.createObjectURL(file);
                      setPreview(objectUrl);
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                    required={id === undefined}
                  />
                  <p className="text-xs text-gray-500 mt-1">Maks 1 MB. Format: JPG, JPEG, WebP.</p>
                </div>
              </div>

              <div className="mt-6">
                <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-2">Alamat *</label>
                <textarea
                  {...fieldErrorProps('location')}
                  value={location}
                  onChange={(e) => {
                    clearFieldError('location');
                    setLocation(e.target.value);
                  }}
                  rows={3}
                  maxLength={SHORT_TEXT_MAX_LENGTH}
                  required
                  placeholder="Masukkan alamat spot foto"
                />
                {fieldErrorMessage('location')}
              </div>

              <div className="mt-6">
                <label htmlFor="location_map" className="block text-sm font-medium text-gray-700 mb-2">Embed Map</label>
                <input
                  type="text"
                  id="location_map"
                  name="location_map"
                  value={locationMap}
                  onChange={(e) => {
                    setLocationMapError(null);
                    setLocationMap(e.target.value);
                  }}
                  aria-invalid={locationMapError ? true : undefined}
                  aria-describedby={locationMapError ? 'location_map-error location_map-help' : 'location_map-help'}
                  className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${locationMapError ? 'border-red-600' : 'border-gray-300'}`}
                  placeholder={`cth: ${GOOGLE_MAPS_EMBED_EXAMPLE}`}
                />
                {locationMapError && (
                  <p id="location_map-error" className="text-sm text-red-600 mt-1">{locationMapError}</p>
                )}
                <p id="location_map-help" className="text-xs text-gray-500 mt-1">
                  Opsional. Di Google Maps buka Bagikan, pilih Sematkan peta, lalu salin nilai <code>src</code> saja dari kode iframe. Contoh: <span className="break-all">{GOOGLE_MAPS_EMBED_EXAMPLE}</span>
                </p>
              </div>

              <div className="mt-6">
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">Deskripsi Singkat *</label>
                <textarea
                  {...fieldErrorProps('description')}
                  value={description}
                  onChange={(e) => {
                    clearFieldError('description');
                    setDescription(e.target.value);
                  }}
                  rows={3}
                  maxLength={SHORT_TEXT_MAX_LENGTH}
                  required
                  placeholder="Masukkan deskripsi singkat spot foto"
                />
                {fieldErrorMessage('description')}
              </div>

              <div className="mt-6">
                <label htmlFor="full_description" className="block text-sm font-medium text-gray-700 mb-2">Deskripsi Lengkap *</label>
                <textarea
                  {...fieldErrorProps('full_description')}
                  value={fullDescription}
                  onChange={(e) => {
                    clearFieldError('full_description');
                    setFullDescription(e.target.value);
                  }}
                  rows={6}
                  maxLength={PHOTO_SPOT_FULL_DESCRIPTION_MAX_LENGTH}
                  required
                  placeholder="Masukkan deskripsi lengkap spot foto"
                />
                {fieldErrorMessage('full_description')}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Atraksi Terdekat</h2>
                <button
                  type="button"
                  onClick={addArrayItemNearestAttraction}
                  className="text-primary hover:text-primary-dark text-sm font-medium flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" /> Tambah Atraksi
                </button>
              </div>
              <div className="space-y-4">
                {nearestAttraction.map((attraction, index) => (
                  <div key={`attraction-${index}`} className="flex gap-3 items-start">
                    <input
                      type="text"
                      value={attraction}
                      onChange={(e) =>
                        setNearestAttraction(
                          nearestAttraction.map((item, i) => (i === index ? e.target.value : item))
                        )
                      }
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                      placeholder="Nama atraksi terdekat"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => removeArrayItemNearestAttraction(index)}
                      className="p-2 text-red-600 hover:text-red-800"
                      title="Hapus"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Tips Fotografi</h2>
                <button
                  type="button"
                  onClick={addArrayItemTips}
                  className="text-primary hover:text-primary-dark text-sm font-medium flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" /> Tambah Tips
                </button>
              </div>
              <div className="space-y-4">
                {tips.map((tip, index) => (
                  <div key={`tip-${index}`} className="flex gap-3 items-start">
                    <input
                      type="text"
                      value={tip}
                      onChange={(e) =>
                        setTips(tips.map((item, i) => (i === index ? e.target.value : item)))
                      }
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                      placeholder="cth: Datang 30 menit sebelum matahari terbenam"
                      aria-label={`Tips ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeArrayItemTips(index)}
                      className="p-2 text-red-600 hover:text-red-800"
                      title="Hapus"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Galeri</h2>
                <button
                  type="button"
                  onClick={gallerySlots.addSlot}
                  disabled={isSaving}
                  className="text-primary hover:text-primary-dark text-sm font-medium flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" /> Tambah Gambar
                </button>
              </div>

              {isEdit && galleriesUpdate.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                  {galleriesUpdate.map((gallery) => (
                    <div key={gallery.id} className="relative overflow-hidden rounded-lg border border-gray-200">
                      <img
                        src={storageUrl(gallery.image)}
                        alt={`Galeri ${gallery.id}`}
                        className="h-44 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteGallery(gallery.id)}
                        disabled={deletingGalleryIds.has(gallery.id)}
                        className="absolute top-2 right-2 rounded-full bg-white p-2 text-red-600 shadow disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Hapus galeri"
                        aria-label={`Hapus gambar galeri ${gallery.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-4">
                {gallerySlots.slots.map((slot, index) => (
                  <div key={slot.id} className="flex gap-3 items-start">
                    <div className="flex-1">
                      <input
                        type="file"
                        accept="image/jpeg,image/webp"
                        onChange={(e) => gallerySlots.pickFile(slot.id, e)}
                        disabled={isSaving}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                        aria-label={`Gambar galeri ${index + 1}`}
                      />
                      <p className="text-sm text-gray-600 mt-1">
                        {slot.file ? `File dipilih: ${slot.file.name}` : 'Belum ada file dipilih.'}
                      </p>
                      {gallerySlots.slotErrors[slot.id] && (
                        <p className="text-sm text-red-600 mt-1" role="alert">
                          {gallerySlots.slotErrors[slot.id]}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => gallerySlots.removeSlot(slot.id)}
                      disabled={isSaving}
                      className="p-2 text-red-600 hover:text-red-800"
                      title="Hapus"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('/admin/photo-spots')}
                className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max"
              >
                <X className="h-4 w-4" />
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md flex gap-2 items-center transition-colors duration-200 w-max disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Menyimpan...' : isEdit ? 'Edit Spot Foto' : 'Tambah Spot Foto'}
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="flex flex-col items-center py-12">
          <PuffLoader color={'#4B5563'} loading size={40} className="mb-6" />
          <p className="text-gray-500">Memuat data spot foto...</p>
        </div>
      )}
    </div>
  );
};

export default PhotoSpotForm;
