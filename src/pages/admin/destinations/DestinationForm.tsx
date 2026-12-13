import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/authContextValue';
import {
  createDestination,
  getDestination,
  getDestinations,
  updateDestination,
} from '../../../services/destinationsApi';
import type { DestinationPayload, DestinationGalleryImage } from '../../../types/destination';
import { storageUrl } from '../../../utils/storageUrl';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { useObjectUrl } from '../../../hooks/useObjectUrl';
import { ApiError } from '../../../lib/api';
import { locationMapApiError, locationMapLinkError } from '../../../utils/locationMapUrl';
import { Save, ArrowLeft, Plus, X, Upload, ImagePlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyFormData: DestinationPayload = {
  title: '',
  description: '',
  fullDescription: '',
  category: '',
  price: '',
  location: '',
  locationMap: '',
  openHours: '',
  facilities: [''],
  activities: [''],
  tips: [''],
  image: null,
};

const fallbackCategoryOptions = ['Pantai', 'Monumen', 'Alam', 'Teluk', 'Air Terjun'];

const dynamicListMeta: Record<
  'facilities' | 'activities' | 'tips',
  { heading: string; removeLabel: string; placeholder: string }
> = {
  facilities: {
    heading: 'Fasilitas',
    removeLabel: 'fasilitas',
    placeholder: 'Nama fasilitas',
  },
  activities: {
    heading: 'Aktivitas',
    removeLabel: 'aktivitas',
    placeholder: 'Nama aktivitas',
  },
  tips: {
    heading: 'Tips Kunjungan',
    removeLabel: 'tips kunjungan',
    placeholder: 'Tips untuk pengunjung',
  },
};

const cleanItems = (items: string[]) => items.map((item) => item.trim()).filter(Boolean);

const revokeObjectUrls = (urls: string[]) => {
  urls.forEach((url) => URL.revokeObjectURL(url));
};

const DestinationForm: React.FC = () => {
  const { slug: id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const { token } = useAuth();
  const [isLoading, setIsLoading] = useState(isEdit);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [locationMapError, setLocationMapError] = useState<string | null>(null);
  const [hasLoadedDestination, setHasLoadedDestination] = useState(!isEdit);
  const [categories, setCategories] = useState<string[]>([]);
  // Image already stored on the server; a newly picked file previews through useObjectUrl instead.
  const [serverImageUrl, setServerImageUrl] = useState<string | null>(null);

  // Gallery states
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([]);
  const [existingGalleries, setExistingGalleries] = useState<DestinationGalleryImage[]>([]);
  const [removedGalleryIds, setRemovedGalleryIds] = useState<number[]>([]);
  // Latest gallery preview URLs, read by the reset and unmount paths so they never revoke from a stale closure.
  const galleryPreviewsRef = useRef<string[]>([]);

  const [formData, setFormData] = useState<DestinationPayload>(emptyFormData);
  const selectedImageUrl = useObjectUrl(formData.image ?? null);
  const imagePreview = selectedImageUrl ?? serverImageUrl;
  const handleApiError = useApiErrorHandler();

  useEffect(() => {
    let isActive = true;

    getDestinations({ perPage: 1 })
      .then((result) => {
        if (isActive) {
          setCategories(result.meta.filters.categories);
        }
      })
      .catch(() => {
        if (isActive) {
          setCategories([]);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    galleryPreviewsRef.current = galleryPreviews;
  }, [galleryPreviews]);

  useEffect(() => {
    const latestGalleryPreviewsRef = galleryPreviewsRef;

    return () => {
      revokeObjectUrls(latestGalleryPreviewsRef.current);
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    revokeObjectUrls(galleryPreviewsRef.current);
    galleryPreviewsRef.current = [];
    setGalleryFiles([]);
    setGalleryPreviews([]);
    setExistingGalleries([]);
    setRemovedGalleryIds([]);

    if (!isEdit || !id) {
      setIsLoading(false);
      setFormData(emptyFormData);
      setServerImageUrl(null);
      setLoadError(null);
      setHasLoadedDestination(true);
      return () => {
        isActive = false;
      };
    }

    setIsLoading(true);
    setError(null);
    setLoadError(null);
    setHasLoadedDestination(false);
    setFormData(emptyFormData);
    setServerImageUrl(null);

    getDestination(id)
      .then((destination) => {
        if (!isActive) {
          return;
        }

        setFormData({
          title: destination.title,
          description: destination.description,
          fullDescription: destination.fullDescription,
          category: destination.category,
          price: destination.price,
          location: destination.location,
          locationMap: destination.locationMap ?? '',
          openHours: destination.openHours,
          facilities: destination.facilities.length > 0 ? destination.facilities : [''],
          activities: destination.activities.length > 0 ? destination.activities : [''],
          tips: destination.tips.length > 0 ? destination.tips : [''],
          image: null,
        });
        setServerImageUrl(storageUrl(destination.image));
        setExistingGalleries(destination.galleries ?? []);
        setHasLoadedDestination(true);
      })
      .catch(() => {
        if (isActive) {
          setLoadError('Destinasi belum dapat dimuat. Silakan kembali ke daftar destinasi dan coba lagi.');
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isEdit, id]);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    if (name === 'locationMap') {
      setLocationMapError(null);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleArrayChange = (field: 'facilities' | 'activities' | 'tips', index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].map((item, i) => (i === index ? value : item)),
    }));
  };

  const addArrayItem = (field: 'facilities' | 'activities' | 'tips') => {
    setFormData((prev) => ({
      ...prev,
      [field]: [...prev[field], ''],
    }));
  };

  const removeArrayItem = (field: 'facilities' | 'activities' | 'tips', index: number) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the input so picking the same file again still fires onChange.
    event.target.value = '';
    if (!file) {
      return;
    }
    setFormData((prev) => ({ ...prev, image: file }));
  };

  // Gallery handlers
  const handleGalleryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // Copy the FileList before clearing the input, which empties it.
    const newFiles = Array.from(event.target.files ?? []);
    // Clear the input so a file removed from the gallery can be picked again.
    event.target.value = '';
    if (newFiles.length === 0) {
      return;
    }

    const newPreviews = newFiles.map((file) => URL.createObjectURL(file));
    setGalleryFiles((prev) => [...prev, ...newFiles]);
    setGalleryPreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeGalleryFile = (index: number) => {
    // Revoke outside the updater: StrictMode runs updaters twice.
    const removed = galleryPreviews[index];
    if (removed) {
      URL.revokeObjectURL(removed);
    }
    setGalleryFiles((prev) => prev.filter((_, i) => i !== index));
    setGalleryPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingGallery = (galleryId: number) => {
    setExistingGalleries((prev) => prev.filter((g) => g.id !== galleryId));
    setRemovedGalleryIds((prev) => [...prev, galleryId]);
  };

  const destinationPayload = (): DestinationPayload => ({
    ...formData,
    title: formData.title.trim(),
    description: formData.description.trim(),
    fullDescription: formData.fullDescription.trim(),
    category: formData.category.trim(),
    price: formData.price.trim(),
    location: formData.location.trim(),
    locationMap: formData.locationMap?.trim(),
    openHours: formData.openHours.trim(),
    facilities: cleanItems(formData.facilities),
    activities: cleanItems(formData.activities),
    tips: cleanItems(formData.tips),
    gallery: galleryFiles.length > 0 ? galleryFiles : undefined,
    removedGalleryIds: removedGalleryIds.length > 0 ? removedGalleryIds : undefined,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!token) {
      setError('Sesi admin tidak valid.');
      return;
    }

    if (isEdit && !hasLoadedDestination) {
      setLoadError('Data awal destinasi belum berhasil dimuat. Update dibatalkan agar data tidak tertimpa.');
      return;
    }

    const mapError = locationMapLinkError(formData.locationMap ?? '');
    setLocationMapError(mapError);
    if (mapError) {
      document.getElementById('locationMap')?.focus();
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      if (isEdit && id) {
        await updateDestination(id, destinationPayload(), token);
        toast.success('Destinasi berhasil diperbarui.');
      } else {
        await createDestination(destinationPayload(), token);
        toast.success('Destinasi berhasil ditambahkan.');
      }

      navigate('/admin/destinations');
    } catch (saveError) {
      handleApiError(saveError);
      setError('Gagal menyimpan destinasi.');
      const apiMapError =
        saveError instanceof ApiError && saveError.status === 422
          ? locationMapApiError(saveError.errors, 'locationMap')
          : null;
      if (apiMapError) {
        setLocationMapError(apiMapError);
        document.getElementById('locationMap')?.focus();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const categoryOptions = [...new Set([...fallbackCategoryOptions, ...categories])];

  if (formData.category && !categoryOptions.includes(formData.category)) {
    categoryOptions.push(formData.category);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => navigate('/admin/destinations')}
            aria-label="Kembali ke daftar destinasi"
            className="mr-4 p-2 text-gray-600 hover:text-gray-800"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="text-2xl font-bold text-gray-800">
            {isEdit ? 'Edit Destinasi' : 'Tambah Destinasi'}
          </h1>
        </div>
      </div>

      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      ) : null}

      {isLoading ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-gray-500">Memuat destinasi...</p>
        </div>
      ) : isEdit && loadError ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-red-700 mb-4">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/admin/destinations')}
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors duration-200"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Kembali ke Daftar Destinasi
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Informasi Dasar</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="destination-title" className="block text-sm font-medium text-gray-700 mb-2">
                  Nama Destinasi *
                </label>
                <input
                  id="destination-title"
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label htmlFor="destination-category" className="block text-sm font-medium text-gray-700 mb-2">
                  Kategori *
                </label>
                <select
                  id="destination-category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                >
                  <option value="">Pilih Kategori</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="destination-price" className="block text-sm font-medium text-gray-700 mb-2">
                  Harga Tiket *
                </label>
                <input
                  id="destination-price"
                  type="text"
                  name="price"
                  value={formData.price}
                  onChange={handleInputChange}
                  placeholder="Rp 10.000"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label htmlFor="destination-open-hours" className="block text-sm font-medium text-gray-700 mb-2">
                  Jam Buka *
                </label>
                <input
                  id="destination-open-hours"
                  type="text"
                  name="openHours"
                  value={formData.openHours}
                  onChange={handleInputChange}
                  placeholder="08.00 - 17.00 WIB"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div className="mt-6">
              <label htmlFor="destination-location" className="block text-sm font-medium text-gray-700 mb-2">
                Alamat *
              </label>
              <textarea
                id="destination-location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                rows={2}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div className="mt-6">
              <label htmlFor="locationMap" className="block text-sm font-medium text-gray-700 mb-2">
                Link Google Maps
              </label>
              <input
                type="url"
                id="locationMap"
                name="locationMap"
                value={formData.locationMap ?? ''}
                onChange={handleInputChange}
                placeholder="https://maps.app.goo.gl/..."
                aria-invalid={locationMapError ? true : undefined}
                aria-describedby={locationMapError ? 'locationMap-error locationMap-help' : 'locationMap-help'}
                className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${locationMapError ? 'border-red-600' : 'border-gray-300'}`}
              />
              {locationMapError && (
                <p id="locationMap-error" className="text-sm text-red-600 mt-1">{locationMapError}</p>
              )}
              <p id="locationMap-help" className="text-xs text-gray-500 mt-1">Opsional. Link Google Maps yang diawali http:// atau https://, dibuka di tab baru dari halaman destinasi.</p>
            </div>

            <div className="mt-6">
              <p className="block text-sm font-medium text-gray-700 mb-2">
                Gambar Utama{!isEdit ? ' *' : ''}
              </p>
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Pratinjau gambar utama"
                    className="h-32 w-full md:w-56 object-cover rounded border border-gray-200"
                  />
                ) : (
                  <div className="h-32 w-full md:w-56 flex items-center justify-center rounded border border-dashed border-gray-300 text-gray-400 text-sm">
                    Belum ada gambar
                  </div>
                )}
                <label className="relative inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {formData.image ? 'Ganti gambar' : 'Unggah gambar'}
                    <span className="sr-only"> (Gambar Utama)</span>
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/webp"
                    className="sr-only"
                    onChange={handleImageChange}
                  />
                </label>
                {!isEdit ? (
                  <p className="text-xs text-gray-500">Wajib diisi untuk destinasi baru. Maks 1 MB. Format: JPG, JPEG, WebP.</p>
                ) : (
                  <p className="text-xs text-gray-500">Kosongkan jika tidak ingin mengubah gambar. Format: JPG, JPEG, WebP. Maks 1 MB.</p>
                )}
              </div>
            </div>

            <div className="mt-6">
              <label htmlFor="destination-description" className="block text-sm font-medium text-gray-700 mb-2">
                Deskripsi Singkat *
              </label>
              <textarea
                id="destination-description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>

            <div className="mt-6">
              <label htmlFor="destination-full-description" className="block text-sm font-medium text-gray-700 mb-2">
                Deskripsi Lengkap *
              </label>
              <textarea
                id="destination-full-description"
                name="fullDescription"
                value={formData.fullDescription}
                onChange={handleInputChange}
                rows={5}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                required
              />
            </div>
          </div>

          {(['facilities', 'activities', 'tips'] as const).map((field) => {
            const listMeta = dynamicListMeta[field];
            return (
              <div key={field} className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-800">
                    {listMeta.heading}
                  </h2>
                  <button
                    type="button"
                    onClick={() => addArrayItem(field)}
                    className="text-primary hover:text-primary-dark flex items-center"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Tambah
                  </button>
                </div>

                <div className="space-y-3">
                  {formData[field].map((value, index) => (
                    <div key={index} className="flex items-start space-x-2">
                      {field === 'tips' ? (
                        <textarea
                          value={value}
                          onChange={(event) => handleArrayChange(field, index, event.target.value)}
                          rows={2}
                          placeholder={listMeta.placeholder}
                          aria-label={`${listMeta.heading} ${index + 1}`}
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                        />
                      ) : (
                        <input
                          type="text"
                          value={value}
                          onChange={(event) => handleArrayChange(field, index, event.target.value)}
                          aria-label={`${listMeta.heading} ${index + 1}`}
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                          placeholder={listMeta.placeholder}
                        />
                      )}
                      {formData[field].length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeArrayItem(field, index)}
                          aria-label={`Hapus ${listMeta.removeLabel} ${index + 1}`}
                          className={`text-red-600 hover:text-red-800 ${field === 'tips' ? 'mt-2' : ''}`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Gallery Section - Inline */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-800">Galeri Destinasi</h2>
              <label className="relative inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>
                  Tambah Gambar
                  <span className="sr-only"> (Galeri Destinasi)</span>
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handleGalleryChange}
                  multiple
                />
              </label>
            </div>

            {/* Existing galleries (edit mode) */}
            {isEdit && existingGalleries.length > 0 && (
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-2">Gambar yang sudah ada:</p>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {existingGalleries.map((gallery, index) => (
                    <div key={gallery.id} className="relative group rounded-md overflow-hidden border border-gray-200">
                      <img
                        src={storageUrl(gallery.image)}
                        alt={`Galeri ${index + 1}`}
                        className="w-full h-32 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeExistingGallery(gallery.id)}
                        className="absolute top-2 right-2 inline-flex items-center justify-center h-7 w-7 rounded-full bg-red-600 text-white shadow hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-red-600"
                        aria-label="Hapus gambar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* New gallery previews */}
            {galleryPreviews.length > 0 && (
              <div>
                <p className="text-sm text-gray-500 mb-2">Gambar baru yang akan ditambahkan:</p>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {galleryPreviews.map((preview, index) => (
                    <div key={index} className="relative group rounded-md overflow-hidden border border-gray-200">
                      <img
                        src={preview}
                        alt={`Preview ${index + 1}`}
                        className="w-full h-32 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeGalleryFile(index)}
                        className="absolute top-2 right-2 inline-flex items-center justify-center h-7 w-7 rounded-full bg-red-600 text-white shadow hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-red-600"
                        aria-label="Hapus gambar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {(!isEdit || existingGalleries.length === 0) && galleryPreviews.length === 0 && (
              <p className="text-gray-500 text-sm">
                Belum ada gambar di galeri. Klik "Tambah Gambar" untuk menambahkan gambar.
              </p>
            )}

            <p className="text-xs text-gray-500 mt-2">Maks 1 MB per gambar. Format: JPG, JPEG, WebP.</p>
          </div>

          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => navigate('/admin/destinations')}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors duration-200"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-md flex items-center transition-colors duration-200"
            >
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? 'Menyimpan...' : isEdit ? 'Update' : 'Simpan'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default DestinationForm;
