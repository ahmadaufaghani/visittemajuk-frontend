import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, ArrowLeft, Plus, X } from 'lucide-react';
import { useAuth } from '../../../contexts/authContextValue';
import type { AccommodationGallery, RoomTypePayload } from '../../../types/accommodation';
import { ApiError } from '../../../lib/api';
import {
  createAccommodation,
  createAccommodationGallery,
  deleteAccommodationGallery,
  getAccommodation,
  getAccommodations,
  updateAccommodation,
} from '../../../services/accommodationsApi';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { PuffLoader } from 'react-spinners';
import toast from 'react-hot-toast';
import { storageUrl } from '../../../utils/storageUrl';
import { GOOGLE_MAPS_EMBED_EXAMPLE, locationMapEmbedError } from '../../../utils/locationMapUrl';
import { galleryUploadErrorMessage, saveRecordWithGallery } from '../../../utils/gallerySlots';
import { useGallerySlots } from '../../../hooks/useGallerySlots';
import {
  CAPACITY_MAX,
  PRICE_MAX,
  SHORT_TEXT_MAX_LENGTH,
  accommodationFieldOrder,
  accommodationFormErrors,
  roomTypePriceFromApi,
  shiftRowErrors,
  type FieldErrors,
} from '../../../utils/contentFieldLimits';
import { focusFirstInvalid, useFieldErrors } from '../../../hooks/useFieldErrors';

const CATEGORY_OPTIONS = ['resort', 'wisma', 'bungalow', 'homestay', 'villa'];

const emptyRoomType: RoomTypePayload = {
  name: '',
  description: '',
  capacity: '1',
  price: '',
};

const AccommodationForm: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const { token } = useAuth();
  const handleApiError = useApiErrorHandler();

  // Basic fields
  const [, setIdAccommodation] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [fullDescription, setFullDescription] = useState<string>('');
  const [image, setImage] = useState<File | string | null>(null);
  const [preview, setPreview] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState<string>('');
  // The raw input text, so an empty input stays empty instead of becoming 0.
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [locationMap, setLocationMap] = useState<string>('');
  const [locationMapError, setLocationMapError] = useState<string | null>(null);
  const { setFieldErrors, clearFieldError, fieldProps, fieldMessage } = useFieldErrors();
  const [contacs, setContacs] = useState<string>('');
  const [siteUrl, setSiteUrl] = useState<string>('');
  const [facilities, setFacilities] = useState<string[]>(['']);
  const [roomTypes, setRoomTypes] = useState<RoomTypePayload[]>([{ ...emptyRoomType }]);

  // Gallery
  const gallerySlots = useGallerySlots(id);
  const { isSaving } = gallerySlots;
  const [galleriesUpdate, setGalleriesUpdate] = useState<AccommodationGallery[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [categories, setCategories] = useState<string[]>([]);

  // Load categories for select
  useEffect(() => {
    getAccommodations({ perPage: 1 })
      .then((result) => setCategories(result.meta.filters.categories))
      .catch(() => setCategories([]));
  }, []);

  const showAccommodation = async (accommodationId: string) => {
    setIsLoading(true);
    getAccommodation(accommodationId)
      .then((res) => {
        setIdAccommodation(res.id);
        setTitle(res.title);
        setDescription(res.description);
        setFullDescription(res.fullDescription);
        setImage(res.image);
        setCategory(res.category);
        setMinPrice(String(res.minPrice));
        setMaxPrice(String(res.maxPrice));
        setLocation(res.location);
        setLocationMap(res.location_map ?? '');
        setContacs(res.contacs);
        setSiteUrl(res.siteUrl ?? '');
        setFacilities(res.facilities.length > 0 ? res.facilities : ['']);
        setGalleriesUpdate(res.accomodation_galleries ?? []);
        setRoomTypes(
          res.roomTypes.length > 0
            ? res.roomTypes.map((rt) => ({
                name: rt.name,
                description: rt.description,
                capacity: String(rt.capacity),
                price: roomTypePriceFromApi(rt.price),
              }))
            : [{ ...emptyRoomType }]
        );
        setIsLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setIsLoading(false);
      });
  };

  useEffect(() => {
    if (isEdit && id) {
      showAccommodation(id);
    }
  }, [isEdit, id]);

  // A picked file answers the "image required" message. The file input's own handler is left as is.
  useEffect(() => {
    if (image) clearFieldError('image');
  }, [image, clearFieldError]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  // Build FormData for main accommodation
  const buildFormData = (): FormData => {
    const formBody = new FormData();
    formBody.append('title', title.trim());
    formBody.append('description', description.trim());
    formBody.append('fullDescription', fullDescription.trim());
    if (image instanceof File) {
      formBody.append('image', image);
    }
    formBody.append('category', category.trim());
    formBody.append('minPrice', minPrice.trim());
    formBody.append('maxPrice', maxPrice.trim());
    formBody.append('location', location.trim());
    formBody.append('location_map', locationMap.trim());
    formBody.append('contacs', contacs.trim());
    if (siteUrl.trim()) formBody.append('siteUrl', siteUrl.trim());

    const cleanedFacilities = facilities.map((f) => f.trim()).filter(Boolean);
    cleanedFacilities.forEach((f, i) => formBody.append(`facilities[${i}]`, f));

    roomTypes.forEach((rt, i) => {
      formBody.append(`roomTypes[${i}][name]`, rt.name.trim());
      formBody.append(`roomTypes[${i}][description]`, rt.description.trim());
      formBody.append(`roomTypes[${i}][capacity]`, rt.capacity.trim());
      formBody.append(`roomTypes[${i}][price]`, rt.price.trim());
    });

    return formBody;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      toast.error('Sesi admin tidak valid.');
      return;
    }

    // The form has noValidate, so these checks stand in for the browser's own.
    const valueErrors = accommodationFormErrors({
      title,
      category,
      contacs,
      location,
      description,
      fullDescription,
      hasImage: !!image,
      minPrice,
      maxPrice,
      siteUrl,
      roomTypes,
    });
    const mapError = locationMapEmbedError(locationMap);
    setFieldErrors(valueErrors);
    setLocationMapError(mapError);
    const invalid: FieldErrors = { ...valueErrors, location_map: mapError ?? undefined };
    if (focusFirstInvalid(accommodationFieldOrder(roomTypes.length).filter((field) => invalid[field]))) {
      return;
    }

    const save = gallerySlots.trackSave();
    const formBody = buildFormData();
    // The record and mode at submit: the admin may switch the form to another record before
    // this save finishes.
    const editId = isEdit ? id : undefined;

    try {
      // Gallery uploads need the saved record, so they start only after the main data is stored.
      // The accommodation resource uses its slug as `id`.
      await saveRecordWithGallery({
        slots: gallerySlots.slots,
        moduleLabel: 'Akomodasi',
        title: title.trim(),
        isCurrent: save.isCurrent,
        saveRecord: async () => {
          if (editId) {
            await updateAccommodation(editId, formBody, token);
            return { id: editId, isCreated: false };
          }
          const res = await createAccommodation(formBody, token);
          return { id: res.id, isCreated: true };
        },
        uploadFile: (accommodation, file) => {
          const formGallery = new FormData();
          formGallery.append('image', file);
          formGallery.append('accomodation_id', accommodation.id);
          return createAccommodationGallery(formGallery, token);
        },
        describeError: (err) => galleryUploadErrorMessage(err instanceof ApiError ? err : null),
        onRecordSaved: () => gallerySlots.clearSlotErrors(),
        onUploadsFinished: (accommodation, result) => {
          if (result.failed.length === 0) {
            toast.success(editId ? 'Akomodasi berhasil diperbarui.' : 'Akomodasi berhasil ditambahkan.');
            navigate('/admin/accommodations', { replace: true });
            return;
          }

          // Keep the admin on the form with the failed slots. A new accommodation moves to its
          // edit route, so the next save updates it instead of creating another one.
          gallerySlots.applyUploadResult(result);
          setGalleriesUpdate((prev) => [...prev, ...result.uploaded.map(({ gallery }) => gallery)]);
          toast.error(
            `Akomodasi tersimpan, tetapi ${result.failed.length} gambar galeri gagal diunggah.`
          );
          if (accommodation.isCreated) {
            gallerySlots.keepSlotsFor(accommodation.id);
            navigate(`/admin/accommodations/edit/${accommodation.id}`, { replace: true });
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

  // Facilities helpers
  const addFacility = () => setFacilities((prev) => [...prev, '']);
  const removeFacility = (index: number) =>
    setFacilities(facilities.filter((_, i) => i !== index));
  const handleFacilityChange = (index: number, value: string) =>
    setFacilities(facilities.map((item, i) => (i === index ? value : item)));

  // Room type helpers
  const addRoom = () => setRoomTypes((prev) => [...prev, { ...emptyRoomType }]);
  const removeRoom = (index: number) => {
    setRoomTypes(roomTypes.filter((_, i) => i !== index));
    // Messages are keyed by row, so the rows below move up with their messages.
    setFieldErrors((prev) => shiftRowErrors(prev, 'roomTypes', index));
  };
  const handleRoomChange = (index: number, field: keyof RoomTypePayload, value: string) => {
    clearFieldError(`roomTypes.${index}.${field}`);
    setRoomTypes(roomTypes.map((room, i) => (i === index ? { ...room, [field]: value } : room)));
  };

  const categoryOptions = [...new Set([...CATEGORY_OPTIONS, ...categories])];
  if (category && !categoryOptions.includes(category)) {
    categoryOptions.push(category);
  }

  return (
    <div className="space-y-6">
      {!isLoading ? (
        <>
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => navigate('/admin/accommodations')}
                className="mr-4 p-2 text-gray-600 hover:text-gray-800"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="text-lg md:text-2xl font-bold text-gray-800">
                {isEdit ? 'Edit Akomodasi' : 'Tambah Akomodasi'}
              </h1>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Basic Info */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Informasi Dasar</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                    Nama Akomodasi *
                  </label>
                  <input
                    {...fieldProps('title')}
                    type="text"
                    value={title}
                    onChange={(e) => {
                      clearFieldError('title');
                      setTitle(e.target.value);
                    }}
                    required
                    placeholder="cth: Resort Bintang Laut"
                  />
                  {fieldMessage('title')}
                </div>

                <div>
                  <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
                    Kategori *
                  </label>
                  <select
                    {...fieldProps('category')}
                    value={category}
                    onChange={(e) => {
                      clearFieldError('category');
                      setCategory(e.target.value);
                    }}
                    required
                  >
                    <option value="">Pilih Kategori</option>
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </option>
                    ))}
                  </select>
                  {fieldMessage('category')}
                </div>

                <div>
                  <label htmlFor="minPrice" className="block text-sm font-medium text-gray-700 mb-2">
                    Harga Minimum (Rp) *
                  </label>
                  <input
                    {...fieldProps('minPrice')}
                    type="number"
                    min="0"
                    max={PRICE_MAX}
                    step="1"
                    value={minPrice}
                    onChange={(e) => {
                      clearFieldError('minPrice');
                      clearFieldError('maxPrice');
                      setMinPrice(e.target.value);
                    }}
                    placeholder="250000"
                    required
                  />
                  {fieldMessage('minPrice')}
                </div>

                <div>
                  <label htmlFor="maxPrice" className="block text-sm font-medium text-gray-700 mb-2">
                    Harga Maksimum (Rp) *
                  </label>
                  <input
                    {...fieldProps('maxPrice')}
                    type="number"
                    min="0"
                    max={PRICE_MAX}
                    step="1"
                    value={maxPrice}
                    onChange={(e) => {
                      clearFieldError('maxPrice');
                      setMaxPrice(e.target.value);
                    }}
                    placeholder="500000"
                    required
                  />
                  {fieldMessage('maxPrice')}
                </div>

                <div>
                  <label htmlFor="contacs" className="block text-sm font-medium text-gray-700 mb-2">
                    Nomor Kontak *
                  </label>
                  <input
                    {...fieldProps('contacs')}
                    type="text"
                    value={contacs}
                    onChange={(e) => {
                      clearFieldError('contacs');
                      setContacs(e.target.value);
                    }}
                    placeholder="cth: +62 8123 4567 890"
                    required
                  />
                  {fieldMessage('contacs')}
                </div>

                <div>
                  <label htmlFor="siteUrl" className="block text-sm font-medium text-gray-700 mb-2">
                    URL Website
                  </label>
                  <input
                    {...fieldProps('siteUrl')}
                    type="url"
                    value={siteUrl}
                    onChange={(e) => {
                      clearFieldError('siteUrl');
                      setSiteUrl(e.target.value);
                    }}
                    maxLength={SHORT_TEXT_MAX_LENGTH}
                    placeholder="https://www.example.com"
                  />
                  {fieldMessage('siteUrl')}
                </div>
              </div>

              <div className="mt-6">
                <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-2">
                  Alamat *
                </label>
                <textarea
                  {...fieldProps('location')}
                  value={location}
                  onChange={(e) => {
                    clearFieldError('location');
                    setLocation(e.target.value);
                  }}
                  rows={2}
                  required
                  placeholder="cth: Jl. Utama Temajuk No. 25, Desa Temajuk, Kecamatan Paloh, Kabupaten Sambas"
                />
                {fieldMessage('location')}
              </div>

              <div className="mt-6">
                <label htmlFor="location_map" className="block text-sm font-medium text-gray-700 mb-2">
                  URL Lokasi Map
                </label>
                <textarea
                  id="location_map"
                  name="location_map"
                  value={locationMap}
                  onChange={(e) => {
                    setLocationMapError(null);
                    setLocationMap(e.target.value);
                  }}
                  rows={2}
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
                <label htmlFor="image" className="block text-sm font-medium text-gray-700 mb-2">
                  Gambar Utama *
                </label>
                {(preview || (isEdit && image)) ? (
                  <img
                    src={preview ? preview : storageUrl(image as string)}
                    className="mb-4 w-64 rounded-md object-cover"
                    alt="Preview gambar utama"
                  />
                ) : null}
                <input
                  {...fieldProps('image')}
                  type="file"
                  accept="image/jpeg,image/webp"
                  onChange={(e) => {
                    const target = e.target as HTMLInputElement & { files: FileList };
                    setImage(target.files[0]);
                    const objectUrl = URL.createObjectURL(target.files[0]);
                    setPreview(objectUrl);
                  }}
                  required={!image}
                />
                {fieldMessage('image')}
                <div>
                  <span className="text-xs text-red-700">*ext: .jpg, .jpeg, .webp; max: 1 MB</span>
                </div>
              </div>

              <div className="mt-6">
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                  Deskripsi Singkat *
                </label>
                <textarea
                  {...fieldProps('description')}
                  value={description}
                  onChange={(e) => {
                    clearFieldError('description');
                    setDescription(e.target.value);
                  }}
                  rows={3}
                  required
                  placeholder="Masukkan deskripsi singkat dari akomodasi"
                />
                {fieldMessage('description')}
              </div>

              <div className="mt-6">
                <label htmlFor="fullDescription" className="block text-sm font-medium text-gray-700 mb-2">
                  Deskripsi Lengkap *
                </label>
                <textarea
                  {...fieldProps('fullDescription')}
                  value={fullDescription}
                  onChange={(e) => {
                    clearFieldError('fullDescription');
                    setFullDescription(e.target.value);
                  }}
                  rows={5}
                  required
                  placeholder="Masukkan deskripsi lengkap dari akomodasi"
                />
                {fieldMessage('fullDescription')}
              </div>
            </div>

            {/* Facilities */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Fasilitas</h2>
                <button
                  type="button"
                  onClick={addFacility}
                  className="text-primary hover:text-primary-dark flex items-center"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah
                </button>
              </div>

              <div className="space-y-3">
                {facilities.map((facility, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={facility}
                      onChange={(e) => handleFacilityChange(index, e.target.value)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                      placeholder="Nama fasilitas"
                    />
                    {facilities.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFacility(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Room Types */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Tipe Kamar</h2>
                <button
                  type="button"
                  onClick={addRoom}
                  className="text-primary hover:text-primary-dark flex items-center"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah Kamar
                </button>
              </div>

              <div className="space-y-6">
                {roomTypes.map((room, index) => (
                  <div key={index} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-medium text-gray-800">Kamar {index + 1}</h3>
                      {roomTypes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRoom(index)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor={`roomTypes.${index}.name`}
                          className="block text-sm font-medium text-gray-700 mb-1"
                        >
                          Nama Tipe Kamar *
                        </label>
                        <input
                          {...fieldProps(`roomTypes.${index}.name`)}
                          type="text"
                          value={room.name}
                          onChange={(e) => handleRoomChange(index, 'name', e.target.value)}
                          maxLength={SHORT_TEXT_MAX_LENGTH}
                          placeholder="Kamar Standard"
                          required
                        />
                        {fieldMessage(`roomTypes.${index}.name`)}
                      </div>

                      <div>
                        <label
                          htmlFor={`roomTypes.${index}.price`}
                          className="block text-sm font-medium text-gray-700 mb-1"
                        >
                          Harga per Malam (Rp) *
                        </label>
                        <input
                          {...fieldProps(`roomTypes.${index}.price`)}
                          type="number"
                          min="0"
                          max={PRICE_MAX}
                          step="1"
                          value={room.price}
                          onChange={(e) => handleRoomChange(index, 'price', e.target.value)}
                          placeholder="250000"
                          required
                        />
                        {fieldMessage(`roomTypes.${index}.price`)}
                      </div>

                      <div>
                        <label
                          htmlFor={`roomTypes.${index}.capacity`}
                          className="block text-sm font-medium text-gray-700 mb-1"
                        >
                          Kapasitas (orang) *
                        </label>
                        <input
                          {...fieldProps(`roomTypes.${index}.capacity`)}
                          type="number"
                          min="1"
                          max={CAPACITY_MAX}
                          step="1"
                          value={room.capacity}
                          onChange={(e) => handleRoomChange(index, 'capacity', e.target.value)}
                          placeholder="2"
                          required
                        />
                        {fieldMessage(`roomTypes.${index}.capacity`)}
                      </div>
                    </div>

                    <div className="mt-4">
                      <label
                        htmlFor={`roomTypes.${index}.description`}
                        className="block text-sm font-medium text-gray-700 mb-1"
                      >
                        Deskripsi Kamar *
                      </label>
                      <textarea
                        {...fieldProps(`roomTypes.${index}.description`)}
                        value={room.description}
                        onChange={(e) => handleRoomChange(index, 'description', e.target.value)}
                        placeholder="Deskripsi fasilitas dan kenyamanan kamar"
                        rows={2}
                        required
                      />
                      {fieldMessage(`roomTypes.${index}.description`)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Gallery */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Galeri</h2>
                <button
                  type="button"
                  onClick={gallerySlots.addSlot}
                  disabled={isSaving}
                  className="text-primary hover:text-primary-dark flex items-center"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Tambah
                </button>
              </div>

              {/* Existing galleries (edit mode) */}
              {isEdit && galleriesUpdate.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-5 border border-gray-300 rounded-md mb-4 p-3"
                >
                  <div className="flex gap-4 items-center">
                    <img
                      src={storageUrl(item.image)}
                      className="h-16 w-16 object-cover rounded"
                      alt={`Galeri ${index + 1}`}
                    />
                    <span className="font-semibold">{`Galeri ${index + 1}`}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoading(true);
                      deleteAccommodationGallery(item.id, token as string)
                        .then(() => {
                          toast.success('Galeri berhasil dihapus.');
                          showAccommodation(id!);
                        })
                        .catch((err) => {
                          if (err instanceof ApiError) {
                            toast.error(`Galeri gagal dihapus. Error: ${err.message}`);
                          }
                          setIsLoading(false);
                        });
                    }}
                    className="text-red-600 hover:text-red-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}

              {isEdit && gallerySlots.slots.length >= 1 && (
                <p className="font-semibold text-md pt-2 mb-3">Tambah Galeri Baru</p>
              )}

              {/* New gallery file inputs */}
              <div className="space-y-3">
                {gallerySlots.slots.map((slot, index) => (
                  <div key={slot.id} className="flex items-start space-x-2">
                    <div className="flex-1">
                      <input
                        type="file"
                        accept="image/jpeg,image/webp"
                        onChange={(e) => gallerySlots.pickFile(slot.id, e)}
                        disabled={isSaving}
                        className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent w-full"
                        aria-label={`Gambar galeri baru ${index + 1}`}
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
                      className="mt-2 text-red-600 hover:text-red-800"
                      title="Hapus"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Submit Buttons */}
            <div className="flex justify-end space-x-4">
              <button
                type="button"
                onClick={() => navigate('/admin/accommodations')}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors duration-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-md flex items-center transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="h-4 w-4 mr-2" />
                {isSaving ? 'Menyimpan...' : isEdit ? 'Update' : 'Simpan'}
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="min-h-screen flex flex-col items-center justify-center">
          <PuffLoader
            color={'#4B5563'}
            loading={isLoading}
            size={40}
            className="mb-6"
          />
          <p className="text-gray-600 text-lg">Memuat data akomodasi...</p>
        </div>
      )}
    </div>
  );
};

export default AccommodationForm;