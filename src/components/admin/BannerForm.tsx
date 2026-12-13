import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import { ClipLoader } from 'react-spinners';
import toast from 'react-hot-toast';
import { ApiError } from '../../lib/api';
import { useApiErrorHandler } from '../../hooks/useApiErrorHandler';
import { focusFirstInvalid } from '../../hooks/useFieldErrors';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { createBanner, updateBanner } from '../../services/bannersApi';
import type { Banner } from '../../types/banner';
import {
  BANNER_FIELD_ORDER,
  bannerFormErrors,
  isBannerFormDirty,
  splitBannerValidationErrors,
  type BannerField,
} from '../../utils/bannerHelpers';
import { SHORT_TEXT_MAX_LENGTH, type FieldErrors } from '../../utils/contentFieldLimits';
import { validateSiteImageFile } from '../../utils/siteSettingsHelpers';
import { storageUrl } from '../../utils/storageUrl';

const VALIDATION_FALLBACK_MESSAGE = 'Periksa kembali input banner yang bermasalah.';

export interface BannerFormProps {
  menu: string;
  menuLabel: string;
  banner: Banner | null;
  token: string | null;
  onSaved: (banner: Banner) => void;
  onDirtyChange?: (isDirty: boolean) => void;
  idPrefix?: string;
  secondaryAction?: React.ReactNode;
}

const BannerForm: React.FC<BannerFormProps> = ({
  menu,
  menuLabel,
  banner,
  token,
  onSaved,
  onDirtyChange,
  idPrefix = 'banner',
  secondaryAction,
}) => {
  const handleApiError = useApiErrorHandler();

  const [title, setTitle] = useState(banner?.title ?? '');
  const [description, setDescription] = useState(banner?.description ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const bannerId = banner?.id ?? null;
  const baselineTitle = banner?.title ?? '';
  const baselineDescription = banner?.description ?? '';
  const existingImagePath = banner?.image ?? null;

  useEffect(() => {
    setTitle(baselineTitle);
    setDescription(baselineDescription);
    setImageFile(null);
    setFieldErrors({});
    setFormError(null);
  }, [bannerId, baselineTitle, baselineDescription, existingImagePath, menu]);

  const baseline = useMemo(
    () => ({ title: baselineTitle, description: baselineDescription }),
    [baselineTitle, baselineDescription],
  );

  const isDirty = isBannerFormDirty(baseline, { title, description, imageFile });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const localPreviewUrl = useObjectUrl(imageFile);
  const serverImageUrl = existingImagePath ? storageUrl(existingImagePath) : null;
  const previewUrl = localPreviewUrl ?? serverImageUrl;

  const fieldId = (field: BannerField) => `${idPrefix}-${field}`;
  const errorId = (field: BannerField) => `${fieldId(field)}-error`;
  const imageHelpId = `${idPrefix}-image-help`;

  const clearFieldError = (field: BannerField) => {
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const bindField = (field: BannerField) => ({
    id: fieldId(field),
    name: field,
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? errorId(field) : undefined,
    className: `w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${
      fieldErrors[field] ? 'border-red-600' : 'border-gray-300'
    }`,
  });

  const renderFieldMessage = (field: BannerField) =>
    fieldErrors[field] ? (
      <p id={errorId(field)} className="text-sm text-red-600 mt-1">
        {fieldErrors[field]}
      </p>
    ) : null;

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0] ?? null;
    // Reset input value so re-selecting the same file triggers onChange again.
    event.target.value = '';
    if (!selectedFile) {
      return;
    }

    const validationError = validateSiteImageFile(selectedFile);
    if (validationError) {
      setFieldErrors((prev) => ({ ...prev, image: validationError }));
      return;
    }

    setImageFile(selectedFile);
    clearFieldError('image');
    setFormError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmittingRef.current || !token) {
      return;
    }

    setFormError(null);

    const clientErrors = bannerFormErrors({
      title,
      description,
      imageFile,
      hasExistingImage: Boolean(existingImagePath),
    });

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      focusFirstInvalid(
        BANNER_FIELD_ORDER.map((field) => (clientErrors[field] ? fieldId(field) : false)),
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsSaving(true);
    setFieldErrors({});

    try {
      const payload = {
        title,
        description,
        menu,
        image: imageFile,
      };

      const saved = banner
        ? await updateBanner(banner.id, payload, token)
        : await createBanner(payload, token);

      setTitle(saved.title);
      setDescription(saved.description);
      setImageFile(null);
      setFieldErrors({});
      setFormError(null);
      toast.success(banner ? 'Banner berhasil diperbarui.' : 'Banner berhasil ditambahkan.');
      onSaved(saved);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        const { fieldErrors: serverErrors, otherMessages } = splitBannerValidationErrors(
          caught.errors,
        );
        const hasFieldErrors = Object.keys(serverErrors).length > 0;
        const summary = caught.message || VALIDATION_FALLBACK_MESSAGE;

        setFieldErrors(serverErrors);
        if (hasFieldErrors) {
          focusFirstInvalid(
            BANNER_FIELD_ORDER.map((field) => (serverErrors[field] ? fieldId(field) : false)),
          );
        }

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
            : 'Gagal menyimpan data banner.',
        );
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  };

  const titleField = bindField('title');
  const descriptionField = bindField('description');
  const imageField = bindField('image');
  const hasImageError = Boolean(imageField['aria-invalid']);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-700 text-sm">{formError}</p>
        </div>
      )}

      <div>
        <label
          htmlFor={fieldId('title')}
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Judul *
        </label>
        <input
          type="text"
          maxLength={SHORT_TEXT_MAX_LENGTH}
          placeholder={`Masukkan judul banner ${menuLabel.toLowerCase()}`}
          {...titleField}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clearFieldError('title');
            setFormError(null);
          }}
        />
        <div className="flex justify-between gap-4">
          <div>{renderFieldMessage('title')}</div>
          <p className="text-xs text-gray-500 mt-1 shrink-0">
            {title.length}/{SHORT_TEXT_MAX_LENGTH}
          </p>
        </div>
      </div>

      <div>
        <p className="block text-sm font-medium text-gray-700 mb-2">
          Gambar {banner ? '' : '*'}
        </p>
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Pratinjau banner ${menuLabel}`}
              className={`h-36 w-full md:w-64 object-cover rounded border ${
                hasImageError ? 'border-red-600' : 'border-gray-200'
              }`}
            />
          ) : (
            <div
              className={`h-36 w-full md:w-64 flex items-center justify-center rounded border border-dashed text-gray-500 text-sm ${
                hasImageError ? 'border-red-600' : 'border-gray-300'
              }`}
            >
              Belum ada gambar
            </div>
          )}

          <label
            htmlFor={fieldId('image')}
            className="relative inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors w-fit focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>
              {previewUrl ? 'Ganti gambar' : 'Unggah gambar'}
              <span className="sr-only"> (Banner {menuLabel})</span>
            </span>
            <input
              id={fieldId('image')}
              name="image"
              type="file"
              accept="image/jpeg,image/webp"
              className="sr-only"
              aria-invalid={hasImageError || undefined}
              aria-describedby={
                hasImageError ? `${errorId('image')} ${imageHelpId}` : imageHelpId
              }
              onChange={handleImageChange}
            />
          </label>
        </div>
        {renderFieldMessage('image')}
        <p id={imageHelpId} className="text-xs text-gray-500 mt-1">
          {banner
            ? 'Kosongkan jika tidak ingin mengubah gambar. Format: JPG, JPEG, WebP. Maks 1 MB.'
            : `Wajib diunggah untuk banner ${menuLabel.toLowerCase()} baru. Format: JPG, JPEG, WebP. Maks 1 MB.`}
        </p>
      </div>

      <div>
        <label
          htmlFor={fieldId('description')}
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Deskripsi *
        </label>
        <textarea
          rows={4}
          maxLength={SHORT_TEXT_MAX_LENGTH}
          placeholder={`Masukkan deskripsi banner ${menuLabel.toLowerCase()}`}
          {...descriptionField}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            clearFieldError('description');
            setFormError(null);
          }}
        />
        <div className="flex justify-between gap-4">
          <div>{renderFieldMessage('description')}</div>
          <p className="text-xs text-gray-500 mt-1 shrink-0">
            {description.length}/{SHORT_TEXT_MAX_LENGTH}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        {secondaryAction}
        <button
          type="submit"
          disabled={isSaving || !token}
          className="inline-flex items-center justify-center min-h-[44px] bg-primary hover:bg-primary-dark text-white font-medium px-6 py-2.5 rounded-md shadow transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? (
            <>
              <ClipLoader color="#ffffff" loading={isSaving} size={18} className="mr-2" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" aria-hidden="true" />
              <span>{banner ? 'Simpan Perubahan' : 'Simpan Banner'}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};

export default BannerForm;
