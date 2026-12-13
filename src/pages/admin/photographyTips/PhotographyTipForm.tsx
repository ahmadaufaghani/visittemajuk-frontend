import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/authContextValue';
import {
  createPhotographyTip,
  updatePhotographyTip,
  getAdminPhotographyTips,
} from '../../../services/photographyTipsApi';
import { storageUrl } from '../../../utils/storageUrl';
import { ApiError } from '../../../lib/api';
import { useApiErrorHandler } from '../../../hooks/useApiErrorHandler';
import { normalizeValidationErrors } from '../../../utils/siteSettingsHelpers';
import { Save, ArrowLeft, Upload, AlertCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const LIST_PATH = '/admin/photo-spots/photography-tips';
const VALID_ID_PATTERN = /^[1-9]\d*$/;

const VALIDATION_FALLBACK_MESSAGE = 'Periksa kembali input yang bermasalah.';

const FORM_FIELDS = ['title', 'description', 'order', 'image'] as const;
type FormField = (typeof FORM_FIELDS)[number];
type FieldErrors = Partial<Record<FormField, string[]>>;
type LoadStatus = 'loading' | 'loaded' | 'not-found' | 'error';

function isFormField(key: string): key is FormField {
  return (FORM_FIELDS as readonly string[]).includes(key);
}

function splitValidationErrors(errors: Record<string, string[]> | undefined) {
  const fieldErrors: FieldErrors = {};
  const otherMessages: string[] = [];

  Object.entries(normalizeValidationErrors(errors)).forEach(([key, messages]) => {
    if (isFormField(key)) {
      fieldErrors[key] = messages;
    } else {
      otherMessages.push(...messages);
    }
  });

  return { fieldErrors, otherMessages };
}

const inputClass = (hasError: boolean) =>
  `w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${
    hasError ? 'border-red-500' : 'border-gray-300'
  }`;

const FieldError: React.FC<{ id: string; messages?: string[] }> = ({ id, messages }) => {
  if (!messages || messages.length === 0) return null;

  return (
    <div id={id} className="mt-1 space-y-0.5">
      {messages.map((message, index) => (
        <p key={`${message}-${index}`} className="text-sm text-red-600">
          {message}
        </p>
      ))}
    </div>
  );
};

const PhotographyTipForm: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = id !== undefined;
  const { token } = useAuth();
  const handleApiError = useApiErrorHandler();
  // The handler's identity follows navigate(); keep it out of the load effect's deps
  // so it cannot re-run (and reset the form) on its own.
  const handleApiErrorRef = useRef(handleApiError);
  useEffect(() => {
    handleApiErrorRef.current = handleApiError;
  }, [handleApiError]);
  // A token change (password change here or a session update from another tab) must not
  // reset or reload the form, so the load effect reads the token from this ref instead.
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const [loadStatus, setLoadStatus] = useState<LoadStatus>(isEdit ? 'loading' : 'loaded');
  const [reloadKey, setReloadKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('0');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [serverImageUrl, setServerImageUrl] = useState<string | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);

  // Only blob: URLs created from the selected file live here; server URLs are never revoked.
  const blobUrlRef = useRef<string | null>(null);

  const replaceLocalPreview = useCallback((file: File | null) => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    const nextUrl = file ? URL.createObjectURL(file) : null;
    blobUrlRef.current = nextUrl;
    setLocalPreviewUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setTitle('');
    setDescription('');
    setOrder('0');
    setImageFile(null);
    replaceLocalPreview(null);
    setServerImageUrl(null);
    setFormError(null);
    setFieldErrors({});

    if (!isEdit) {
      setLoadStatus('loaded');
      return undefined;
    }

    if (!id || !VALID_ID_PATTERN.test(id)) {
      setLoadStatus('not-found');
      return undefined;
    }

    setLoadStatus('loading');

    // ProtectedRoute only renders admin routes once the session has a token.
    const currentToken = tokenRef.current;
    if (!currentToken) return undefined;

    let isActive = true;
    const tipId = Number(id);

    const loadTip = async () => {
      try {
        const tips = await getAdminPhotographyTips(currentToken);
        if (!isActive) return;

        const tip = tips.find((item) => item.id === tipId);
        if (!tip) {
          setLoadStatus('not-found');
          return;
        }

        setTitle(tip.title);
        setDescription(tip.description);
        setOrder(String(tip.order ?? 0));
        setServerImageUrl(tip.image ? storageUrl(tip.image) : null);
        setLoadStatus('loaded');
      } catch (caught) {
        if (!isActive) return;

        handleApiErrorRef.current(caught);
        if (!(caught instanceof ApiError && caught.status === 401)) {
          setLoadStatus('error');
        }
      }
    };

    void loadTip();

    return () => {
      isActive = false;
    };
  }, [id, isEdit, reloadKey, replaceLocalPreview]);

  const clearFieldError = (field: FormField) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow re-selecting the same file after a validation error.
    event.target.value = '';
    if (!file) return;

    setImageFile(file);
    replaceLocalPreview(file);
    clearFieldError('image');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    if (isEdit && loadStatus !== 'loaded') return;

    setIsSaving(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        order: Number(order) || 0,
        image: imageFile,
      };

      if (isEdit && id) {
        await updatePhotographyTip(Number(id), payload, token);
        toast.success('Tips fotografi berhasil diperbarui.');
      } else {
        await createPhotographyTip(payload, token);
        toast.success('Tips fotografi berhasil dibuat.');
      }

      navigate(LIST_PATH);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        const { fieldErrors: nextFieldErrors, otherMessages } = splitValidationErrors(caught.errors);
        const hasFieldErrors = Object.keys(nextFieldErrors).length > 0;
        const summary = caught.message || VALIDATION_FALLBACK_MESSAGE;

        setFieldErrors(nextFieldErrors);
        if (otherMessages.length > 0) {
          setFormError(otherMessages.join(' '));
        } else if (!hasFieldErrors) {
          setFormError(summary);
        }
        toast.error(summary);
        return;
      }

      handleApiError(caught);
      if (!(caught instanceof ApiError && caught.status === 401)) {
        setFormError(
          caught instanceof ApiError && caught.message
            ? caught.message
            : 'Gagal menyimpan tips fotografi.',
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const imagePreview = localPreviewUrl ?? serverImageUrl;
  const hasTitleError = Boolean(fieldErrors.title?.length);
  const hasDescriptionError = Boolean(fieldErrors.description?.length);
  const hasOrderError = Boolean(fieldErrors.order?.length);
  const hasImageError = Boolean(fieldErrors.image?.length);

  const header = (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => navigate(LIST_PATH)}
        aria-label="Kembali ke daftar tips fotografi"
        className="mr-4 p-2 text-gray-600 hover:text-gray-800"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <h1 className="text-2xl font-bold text-gray-800">
        {isEdit ? 'Edit Tips Fotografi' : 'Tambah Tips Fotografi'}
      </h1>
    </div>
  );

  if (loadStatus === 'loading') {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (loadStatus === 'not-found' || loadStatus === 'error') {
    const isNotFound = loadStatus === 'not-found';

    return (
      <div className="space-y-6">
        {header}
        <div
          role="alert"
          className="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center space-y-4"
        >
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-gray-800">
              {isNotFound ? 'Tips fotografi tidak ditemukan.' : 'Gagal memuat tips fotografi.'}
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
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Coba Lagi
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(LIST_PATH)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
            >
              Kembali ke Daftar Tips Fotografi
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      {formError && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-700 text-sm">{formError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6 space-y-6">
        <div>
          <label
            htmlFor="photography-tip-title"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Judul *
          </label>
          <input
            id="photography-tip-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clearFieldError('title');
            }}
            aria-invalid={hasTitleError}
            aria-describedby={hasTitleError ? 'photography-tip-title-error' : undefined}
            className={inputClass(hasTitleError)}
            required
          />
          <FieldError id="photography-tip-title-error" messages={fieldErrors.title} />
        </div>

        <div>
          <label
            htmlFor="photography-tip-description"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Deskripsi *
          </label>
          <textarea
            id="photography-tip-description"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              clearFieldError('description');
            }}
            rows={4}
            aria-invalid={hasDescriptionError}
            aria-describedby={
              hasDescriptionError ? 'photography-tip-description-error' : undefined
            }
            className={inputClass(hasDescriptionError)}
            required
          />
          <FieldError id="photography-tip-description-error" messages={fieldErrors.description} />
        </div>

        <div>
          <label
            htmlFor="photography-tip-order"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Urutan
          </label>
          <input
            id="photography-tip-order"
            type="number"
            value={order}
            onChange={(e) => {
              setOrder(e.target.value);
              clearFieldError('order');
            }}
            min="0"
            aria-invalid={hasOrderError}
            aria-describedby={hasOrderError ? 'photography-tip-order-error' : undefined}
            className={inputClass(hasOrderError)}
          />
          <FieldError id="photography-tip-order-error" messages={fieldErrors.order} />
        </div>

        <div>
          <p className="block text-sm font-medium text-gray-700 mb-2">
            Gambar
          </p>
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Preview"
                className={`h-32 w-full md:w-56 object-cover rounded border ${
                  hasImageError ? 'border-red-500' : 'border-gray-200'
                }`}
              />
            ) : (
              <div
                className={`h-32 w-full md:w-56 flex items-center justify-center rounded border border-dashed text-gray-400 text-sm ${
                  hasImageError ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                Belum ada gambar
              </div>
            )}
            <label
              htmlFor="photography-tip-image"
              className="relative inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {imageFile ? 'Ganti gambar' : 'Unggah gambar'}
                <span className="sr-only"> (Gambar Tips Fotografi)</span>
              </span>
              <input
                id="photography-tip-image"
                type="file"
                accept="image/jpeg,image/webp"
                className="sr-only"
                aria-invalid={hasImageError}
                aria-describedby={
                  hasImageError
                    ? 'photography-tip-image-error photography-tip-image-help'
                    : 'photography-tip-image-help'
                }
                onChange={handleImageChange}
              />
            </label>
          </div>
          <FieldError id="photography-tip-image-error" messages={fieldErrors.image} />
          <p id="photography-tip-image-help" className="text-xs text-gray-500 mt-1">
            Opsional. Maks 1 MB. Format: JPG, JPEG, WebP.
          </p>
        </div>

        <div className="flex justify-end space-x-4">
          <button
            type="button"
            onClick={() => navigate(LIST_PATH)}
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-md flex items-center transition-colors"
          >
            <Save className="h-4 w-4 mr-2" aria-hidden="true" />
            {isSaving ? 'Menyimpan...' : isEdit ? 'Update' : 'Simpan'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PhotographyTipForm;
