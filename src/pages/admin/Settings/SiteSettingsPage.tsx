import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../contexts/authContextValue';
import { useUnsavedChanges } from '../../../contexts/unsavedChangesContextValue';
import { useSiteSettings } from '../../../hooks/useSiteSettings';
import { useModalDialog } from '../../../hooks/useModalDialog';
import { useObjectUrl } from '../../../hooks/useObjectUrl';
import { updateSiteSettings } from '../../../services/siteSettingsApi';
import { storageUrl } from '../../../utils/storageUrl';
import { showConfirm } from '../../../utils/confirm';
import {
  Save,
  Upload,
  Edit,
  Plus,
  Trash2,
  X,
  Map,
  MapPin,
  Utensils,
  Camera,
  Compass,
  Bus,
  Bed,
  AlertCircle,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  ExternalLink,
} from 'lucide-react';
import { ApiError } from '../../../lib/api';
import { useFooterSocials } from '../../../hooks/useFooterSocials';
import {
  createFooterSocial,
  deleteFooterSocial,
  updateFooterSocial,
} from '../../../services/footerSocialsApi';
import type {
  FooterSocial,
  FooterSocialPayload,
  FooterSocialPlatform,
} from '../../../types/footerSocial';
import type { SiteFeature, SiteSettingsMap } from '../../../types/siteSettings';
import {
  DEFAULT_HOME_SECTION_TITLES,
  MAPPED_SETTINGS_FIELD_KEYS,
  MAPPED_SOCIAL_FIELD_KEYS,
  SITE_SETTINGS_TABS,
  buildSectionTitlesPayload,
  buildSettingsSnapshotFromForm,
  buildSettingsSnapshotFromSettings,
  classifySettingsErrorTabs,
  getFeatureIconLabel,
  getNextSettingsTab,
  getSocialPlatformLabel,
  isSiteSettingsDirty,
  normalizeValidationErrors,
  partitionValidationErrors,
  removeValidationErrorKey,
  removeValidationErrorPrefix,
  reorderListItem,
  resolveErrorTabTarget,
  toNullableText,
  validateSiteImageFile,
  validateSiteSettingsClient,
  type HomeSectionTitleKey,
  type SectionTitleFormValues,
  type SettingsFieldKey,
  type SiteSettingsSnapshot,
  type SiteSettingsTabKey,
  type SocialFieldKey,
} from '../../../utils/siteSettingsHelpers';
import { toSafeHttpUrl } from '../../../utils/safeHttpUrl';
import toast from 'react-hot-toast';

const PAGE_OPTIONS = [
  { value: '/destinasi', label: 'Destinasi' },
  { value: '/akomodasi', label: 'Akomodasi' },
  { value: '/transportasi', label: 'Transportasi' },
  { value: '/kuliner', label: 'Kuliner' },
  { value: '/foto', label: 'Spot Foto' },
  { value: '/ulasan', label: 'Ulasan' },
];

const FEATURE_ICONS = ['Map', 'MapPin', 'Utensils', 'Camera', 'Compass', 'Bus', 'Bed'];

const ICON_COMPONENTS: Record<
  string,
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>
> = {
  Map, MapPin, Utensils, Camera, Compass, Bus, Bed,
};

const INVALID_SOCIAL_URL_MESSAGE = 'URL harus menggunakan protokol http:// atau https:// yang valid.';

const SocialUrlCell: React.FC<{ url: string }> = ({ url }) => {
  const safeUrl = toSafeHttpUrl(url);
  if (safeUrl) {
    return (
      <a href={safeUrl} target="_blank" rel="noopener noreferrer"
        className="text-primary hover:underline">{url}</a>
    );
  }

  return (
    <span className="text-gray-500" title={INVALID_SOCIAL_URL_MESSAGE}>
      <span className="mr-1 rounded bg-red-50 px-1 text-xs font-medium text-red-700">URL tidak valid</span>
      {url}
    </span>
  );
};

const SOCIAL_PLATFORMS: FooterSocialPlatform[] = [
  'instagram', 'facebook', 'twitter', 'tiktok', 'youtube', 'threads', 'other',
];

interface FeatureFormState {
  title: string;
  body: string;
  icon: string;
}

const emptyFeature: FeatureFormState = { title: '', body: '', icon: 'Map' };

interface SocialFormState {
  platform: FooterSocialPlatform;
  label: string;
  url: string;
  order: string;
}

const emptySocialForm: SocialFormState = {
  platform: 'instagram',
  label: '',
  url: '',
  order: '0',
};

const emptySectionTitles: SectionTitleFormValues = {
  features: '',
  destinations: '',
  accommodations: '',
  photo_spots: '',
  testimonials: '',
};

const HOME_SECTION_TITLE_FIELDS: ReadonlyArray<{
  key: Exclude<HomeSectionTitleKey, 'features'>;
  fieldKey: SettingsFieldKey;
  label: string;
}> = [
  { key: 'destinations', fieldKey: 'home.section_titles.destinations', label: 'Judul Bagian Destinasi' },
  { key: 'accommodations', fieldKey: 'home.section_titles.accommodations', label: 'Judul Bagian Akomodasi' },
  { key: 'photo_spots', fieldKey: 'home.section_titles.photo_spots', label: 'Judul Bagian Spot Foto' },
  { key: 'testimonials', fieldKey: 'home.section_titles.testimonials', label: 'Judul Bagian Ulasan Pengunjung' },
];

function getFieldClassName(hasError: boolean): string {
  return `w-full px-3 py-2 border rounded-md focus:ring-2 focus:border-transparent ${
    hasError
      ? 'border-red-500 focus:ring-red-500'
      : 'border-gray-300 focus:ring-primary'
  }`;
}

function renderFieldErrors(messages?: string[]): React.ReactNode {
  if (!messages || messages.length === 0) {
    return null;
  }

  return (
    <div className="mt-1 space-y-0.5">
      {messages.map((message, index) => (
        <p key={`${message}-${index}`} className="text-xs text-red-600">
          {message}
        </p>
      ))}
    </div>
  );
}

type SiteImageSlot = 'hero' | 'intro' | 'cta';

interface SiteImageUploadFieldProps {
  label: string;
  accessibleLabel?: string;
  previewSrc: string;
  previewAlt: string;
  file: File | null;
  inputRef: React.RefObject<HTMLInputElement>;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onCancel: () => void;
  errors?: string[];
  extraHint?: string;
}

const SiteImageUploadField: React.FC<SiteImageUploadFieldProps> = ({
  label,
  accessibleLabel,
  previewSrc,
  previewAlt,
  file,
  inputRef,
  onChange,
  onCancel,
  errors,
  extraHint,
}) => {
  const slotAccessibleLabel = accessibleLabel ?? label;

  return (
    <div>
      <p className="block text-sm font-medium text-gray-700 mb-1">{label}</p>
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <img
          src={previewSrc}
          alt={previewAlt}
          className="h-32 w-full md:w-56 object-cover rounded border border-gray-200"
        />
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {file ? 'Ganti gambar' : 'Unggah gambar'}
                <span className="sr-only"> ({slotAccessibleLabel})</span>
              </span>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/webp"
                className="sr-only"
                onChange={onChange}
              />
            </label>
            {file && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                Batal ganti gambar
              </button>
            )}
          </div>
          {file && (
            <p className="text-xs font-medium text-gray-700 break-all">
              File terpilih: {file.name}
            </p>
          )}
          <p className="text-xs text-gray-500">Maks 1 MB. Format: JPG, JPEG, WebP.</p>
          {extraHint && <p className="text-xs text-gray-500">{extraHint}</p>}
        </div>
      </div>
      {renderFieldErrors(errors)}
    </div>
  );
};

const SiteSettingsPage: React.FC = () => {
  const { token } = useAuth();
  const { setHasUnsavedChanges } = useUnsavedChanges();
  const { settings, reload, isLoading, error: settingsError } = useSiteSettings();
  const {
    socials,
    reload: reloadSocials,
    isLoading: isLoadingSocials,
    error: socialsError,
  } = useFooterSocials({ admin: true, token });
  const [activeTab, setActiveTab] = useState<SiteSettingsTabKey>('home');
  const [isSaving, setIsSaving] = useState(false);
  const [isSocialSaving, setIsSocialSaving] = useState(false);
  const isSavingRef = useRef(false);
  const isSocialSavingRef = useRef(false);
  const deletingSocialIdsRef = useRef<Set<number>>(new Set());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [baseline, setBaseline] = useState<{
    source: SiteSettingsMap;
    snapshot: SiteSettingsSnapshot;
  } | null>(null);

  const heroImageInputRef = useRef<HTMLInputElement | null>(null);
  const introImageInputRef = useRef<HTMLInputElement | null>(null);
  const ctaImageInputRef = useRef<HTMLInputElement | null>(null);
  const tabButtonRefs = useRef<Record<SiteSettingsTabKey, HTMLButtonElement | null>>({
    home: null,
    footer: null,
  });

  const handleTabKeyDown = (
    currentTab: SiteSettingsTabKey,
    event: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const nextTab = getNextSettingsTab(currentTab, event.key);
    if (!nextTab) {
      return;
    }
    event.preventDefault();
    setActiveTab(nextTab);
    tabButtonRefs.current[nextTab]?.focus();
  };

  // Home fields
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [heroButtonText, setHeroButtonText] = useState('');
  const [heroButtonLink, setHeroButtonLink] = useState('');
  const [heroImageFile, setHeroImageFile] = useState<File | null>(null);

  const [introTitle, setIntroTitle] = useState('');
  const [introBody, setIntroBody] = useState('');
  const [introImageFile, setIntroImageFile] = useState<File | null>(null);

  const [features, setFeatures] = useState<SiteFeature[]>([]);
  const [featureIndex, setFeatureIndex] = useState<number | null>(null);
  const [featureForm, setFeatureForm] = useState<FeatureFormState>(emptyFeature);
  const [isFeatureFormOpen, setIsFeatureFormOpen] = useState(false);
  const [sectionTitles, setSectionTitles] = useState<SectionTitleFormValues>(emptySectionTitles);

  const [ctaTitle, setCtaTitle] = useState('');
  const [ctaBody, setCtaBody] = useState('');
  const [ctaButtonText, setCtaButtonText] = useState('');
  const [ctaButtonLink, setCtaButtonLink] = useState('');
  const [ctaImageFile, setCtaImageFile] = useState<File | null>(null);

  const heroImageObjectUrl = useObjectUrl(heroImageFile);
  const introImageObjectUrl = useObjectUrl(introImageFile);
  const ctaImageObjectUrl = useObjectUrl(ctaImageFile);

  // Footer fields
  const [brandText, setBrandText] = useState('');
  const [brandTagline, setBrandTagline] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  // Social form
  const [socialForm, setSocialForm] = useState<SocialFormState>(emptySocialForm);
  const [editingSocialId, setEditingSocialId] = useState<number | null>(null);
  const [isSocialFormOpen, setIsSocialFormOpen] = useState(false);
  const [socialFormError, setSocialFormError] = useState<string | null>(null);
  const [socialFieldErrors, setSocialFieldErrors] = useState<Record<string, string[]>>({});

  const closeFeatureForm = () => setIsFeatureFormOpen(false);
  const featureTitleInputRef = useRef<HTMLInputElement>(null);
  const featureDialogRef = useModalDialog<HTMLDivElement>({
    isOpen: isFeatureFormOpen,
    onClose: closeFeatureForm,
    initialFocusRef: featureTitleInputRef,
  });

  // Backdrop, X, Batal, and Escape. The save request is never aborted, so
  // closing waits until it settles.
  const closeSocialForm = () => {
    if (!isSocialSavingRef.current) {
      setIsSocialFormOpen(false);
    }
  };
  const socialPlatformSelectRef = useRef<HTMLSelectElement>(null);
  const socialDialogRef = useModalDialog<HTMLDivElement>({
    isOpen: isSocialFormOpen,
    onClose: closeSocialForm,
    isCloseBlocked: isSocialSaving,
    initialFocusRef: socialPlatformSelectRef,
  });

  const clearFieldError = (fieldKey: SettingsFieldKey) => {
    setFieldErrors((prev) => removeValidationErrorKey(prev, fieldKey));
  };

  const clearSocialFieldError = (fieldKey: SocialFieldKey) => {
    setSocialFieldErrors((prev) => removeValidationErrorKey(prev, fieldKey));
  };

  const updateSectionTitle = (key: HomeSectionTitleKey, value: string) => {
    setSectionTitles((prev) => ({ ...prev, [key]: value }));
    clearFieldError(`home.section_titles.${key}`);
  };

  useEffect(() => {
    setHeroTitle(settings['home.hero']?.title ?? '');
    setHeroSubtitle(settings['home.hero']?.subtitle ?? '');
    setHeroButtonText(settings['home.hero']?.button_text ?? '');
    setHeroButtonLink(settings['home.hero']?.button_link ?? '');
    setHeroImageFile(null);

    setIntroTitle(settings['home.intro']?.title ?? '');
    setIntroBody(settings['home.intro']?.body ?? '');
    setIntroImageFile(null);

    const incomingFeatures = settings['home.features'];
    const loadedFeatures = Array.isArray(incomingFeatures) ? incomingFeatures : [];
    setFeatures(loadedFeatures);
    const incomingSectionTitles = settings['home.section_titles'];
    setSectionTitles({
      features: incomingSectionTitles?.features ?? '',
      destinations: incomingSectionTitles?.destinations ?? '',
      accommodations: incomingSectionTitles?.accommodations ?? '',
      photo_spots: incomingSectionTitles?.photo_spots ?? '',
      testimonials: incomingSectionTitles?.testimonials ?? '',
    });

    const cta = settings['home.transport_cta'];
    setCtaTitle(cta?.title ?? '');
    setCtaBody(cta?.body ?? '');
    setCtaButtonText(cta?.button_text ?? '');
    setCtaButtonLink(cta?.button_link ?? '');
    setCtaImageFile(null);

    setBrandText(settings['footer.brand']?.brand_text ?? '');
    setBrandTagline(settings['footer.brand']?.tagline ?? '');
    setContactAddress(settings['footer.contact']?.address ?? '');
    setContactPhone(settings['footer.contact']?.phone ?? '');
    setContactEmail(settings['footer.contact']?.email ?? '');

    if (heroImageInputRef.current) {
      heroImageInputRef.current.value = '';
    }
    if (introImageInputRef.current) {
      introImageInputRef.current.value = '';
    }
    if (ctaImageInputRef.current) {
      ctaImageInputRef.current.value = '';
    }

    setBaseline({
      source: settings,
      snapshot: buildSettingsSnapshotFromSettings({ ...settings, 'home.features': loadedFeatures }),
    });
  }, [settings]);

  const currentSnapshot = useMemo(
    () =>
      buildSettingsSnapshotFromForm({
        heroTitle,
        heroSubtitle,
        heroButtonText,
        heroButtonLink,
        introTitle,
        introBody,
        sectionTitles,
        features,
        ctaTitle,
        ctaBody,
        ctaButtonText,
        ctaButtonLink,
        brandText,
        brandTagline,
        contactAddress,
        contactPhone,
        contactEmail,
      }),
    [
      heroTitle,
      heroSubtitle,
      heroButtonText,
      heroButtonLink,
      introTitle,
      introBody,
      sectionTitles,
      features,
      ctaTitle,
      ctaBody,
      ctaButtonText,
      ctaButtonLink,
      brandText,
      brandTagline,
      contactAddress,
      contactPhone,
      contactEmail,
    ],
  );

  const hasPendingImages = Boolean(heroImageFile || introImageFile || ctaImageFile);
  const isDirty =
    !isLoading &&
    !settingsError &&
    baseline !== null &&
    baseline.source === settings &&
    isSiteSettingsDirty(baseline.snapshot, currentSnapshot, hasPendingImages);

  useEffect(() => {
    setHasUnsavedChanges(isDirty);
  }, [isDirty, setHasUnsavedChanges]);

  useEffect(() => {
    return () => {
      setHasUnsavedChanges(false);
    };
  }, [setHasUnsavedChanges]);

  useEffect(() => {
    if (!isDirty) {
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
  }, [isDirty]);

  const getImageSlotConfig = (slot: SiteImageSlot) => {
    switch (slot) {
      case 'hero':
        return {
          fieldKey: 'home.hero.image' as SettingsFieldKey,
          setFile: setHeroImageFile,
          inputRef: heroImageInputRef,
        };
      case 'intro':
        return {
          fieldKey: 'home.intro.image' as SettingsFieldKey,
          setFile: setIntroImageFile,
          inputRef: introImageInputRef,
        };
      case 'cta':
        return {
          fieldKey: 'home.transport_cta.image' as SettingsFieldKey,
          setFile: setCtaImageFile,
          inputRef: ctaImageInputRef,
        };
    }
  };

  const handleImageFileChange = (
    slot: SiteImageSlot,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) {
      return;
    }

    const { fieldKey, setFile } = getImageSlotConfig(slot);
    const validationError = validateSiteImageFile(selectedFile);
    if (validationError) {
      event.target.value = '';
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: [validationError] }));
      toast.error(validationError);
      return;
    }

    setFile(selectedFile);
    clearFieldError(fieldKey);
  };

  const handleCancelImageChange = (slot: SiteImageSlot) => {
    const { fieldKey, setFile, inputRef } = getImageSlotConfig(slot);
    setFile(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    clearFieldError(fieldKey);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSavingRef.current) {
      return;
    }
    if (isLoading || settingsError) {
      return;
    }

    const clientErrors = validateSiteSettingsClient({ contactEmail });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setActiveTab((currentTab) => resolveErrorTabTarget(currentTab, clientErrors));
      toast.error('Periksa kembali input yang bermasalah.');
      return;
    }

    if (!token) {
      toast.error('Sesi admin tidak valid.');
      return;
    }

    setFieldErrors({});
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const payload: Record<string, unknown> = {
        'home.hero': {
          title: toNullableText(heroTitle),
          subtitle: toNullableText(heroSubtitle),
          button_text: toNullableText(heroButtonText),
          button_link: toNullableText(heroButtonLink),
          ...(heroImageFile ? { image: heroImageFile } : {}),
        },
        'home.intro': {
          title: toNullableText(introTitle),
          body: toNullableText(introBody),
          ...(introImageFile ? { image: introImageFile } : {}),
        },
        'home.features': features,
        'home.transport_cta': {
          title: toNullableText(ctaTitle),
          body: toNullableText(ctaBody),
          button_text: toNullableText(ctaButtonText),
          button_link: toNullableText(ctaButtonLink),
          ...(ctaImageFile ? { image: ctaImageFile } : {}),
        },
        'home.section_titles': buildSectionTitlesPayload(
          settings['home.section_titles'],
          sectionTitles,
        ),
        'footer.brand': {
          brand_text: toNullableText(brandText),
          tagline: toNullableText(brandTagline),
        },
        'footer.contact': {
          address: toNullableText(contactAddress),
          phone: toNullableText(contactPhone),
          email: toNullableText(contactEmail),
        },
      };

      await updateSiteSettings(payload, token);
      toast.success('Pengaturan berhasil diperbarui.');
      await reload();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        const normalized = normalizeValidationErrors(caught.errors);
        if (Object.keys(normalized).length > 0) {
          setFieldErrors(normalized);
          setActiveTab((currentTab) => resolveErrorTabTarget(currentTab, normalized));
        }
        toast.error(caught.message || 'Periksa kembali input yang bermasalah.');
      } else {
        const message = caught instanceof Error ? caught.message : 'Pengaturan belum dapat disimpan.';
        toast.error(message);
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const heroImagePreview = heroImageObjectUrl ?? storageUrl(settings['home.hero']?.image);
  const introImagePreview = introImageObjectUrl ?? storageUrl(settings['home.intro']?.image);
  const ctaImagePreview = ctaImageObjectUrl ?? storageUrl(settings['home.transport_cta']?.image);

  // --- Feature CRUD ---
  const openFeatureForm = (index: number | null) => {
    if (index !== null) {
      const f = features[index];
      setFeatureForm({
        title: f.title ?? '',
        body: f.body ?? '',
        icon: f.icon || emptyFeature.icon,
      });
    } else {
      setFeatureForm(emptyFeature);
    }
    setFeatureIndex(index);
    setIsFeatureFormOpen(true);
  };

  const saveFeature = () => {
    if (!featureForm.title.trim()) {
      toast.error('Judul keunggulan wajib diisi.');
      return;
    }
    const newFeature: SiteFeature = {
      title: featureForm.title.trim(),
      body: featureForm.body.trim(),
      icon: featureForm.icon,
    };
    if (featureIndex !== null) {
      const updated = [...features];
      updated[featureIndex] = newFeature;
      setFeatures(updated);
      setFieldErrors((prev) =>
        removeValidationErrorPrefix(
          removeValidationErrorKey(prev, 'home.features'),
          `home.features.${featureIndex}`,
        ),
      );
    } else {
      setFeatures([...features, newFeature]);
      setFieldErrors((prev) => removeValidationErrorKey(prev, 'home.features'));
    }
    setIsFeatureFormOpen(false);
    setFeatureIndex(null);
    setFeatureForm(emptyFeature);
  };

  const deleteFeature = (index: number) => {
    showConfirm({
      title: 'Hapus Keunggulan',
      message: 'Hapus keunggulan ini?',
      onConfirm: () => {
        setFeatures((prev) => prev.filter((_, i) => i !== index));
        setFieldErrors((prev) => removeValidationErrorPrefix(prev, 'home.features'));
      },
    });
  };

  const moveFeature = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= features.length) {
      return;
    }
    setFeatures((prev) => reorderListItem(prev, index, targetIndex));
    setFieldErrors((prev) => removeValidationErrorPrefix(prev, 'home.features'));
  };

  // --- Social CRUD ---
  const openSocialForm = (social: FooterSocial | null) => {
    if (social) {
      setEditingSocialId(social.id);
      setSocialForm({
        platform: social.platform,
        label: social.label ?? '',
        url: social.url,
        order: String(social.order ?? 0),
      });
    } else {
      setEditingSocialId(null);
      setSocialForm(emptySocialForm);
    }
    setSocialFormError(null);
    setSocialFieldErrors({});
    setIsSocialFormOpen(true);
  };

  const handleSocialSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSocialSavingRef.current) {
      return;
    }
    if (!token) {
      toast.error('Sesi admin tidak valid. Silakan login ulang.');
      return;
    }
    setSocialFormError(null);
    setSocialFieldErrors({});
    if (!socialForm.url.trim()) {
      setSocialFormError('URL wajib diisi.');
      return;
    }
    if (!toSafeHttpUrl(socialForm.url)) {
      setSocialFieldErrors({ url: [INVALID_SOCIAL_URL_MESSAGE] });
      return;
    }

    const payload: FooterSocialPayload = {
      platform: socialForm.platform,
      label: socialForm.label.trim() || null,
      url: socialForm.url.trim(),
      order: Number(socialForm.order) || 0,
    };

    isSocialSavingRef.current = true;
    setIsSocialSaving(true);
    try {
      if (editingSocialId !== null) {
        await updateFooterSocial(editingSocialId, payload, token);
        toast.success('Media sosial berhasil diperbarui.');
      } else {
        await createFooterSocial(payload, token);
        toast.success('Media sosial berhasil ditambahkan.');
      }
      await reloadSocials();
      setIsSocialFormOpen(false);
      setEditingSocialId(null);
      setSocialForm(emptySocialForm);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422 && caught.errors) {
        const normalized = normalizeValidationErrors(caught.errors);
        const { mapped, unmapped } = partitionValidationErrors(
          normalized,
          MAPPED_SOCIAL_FIELD_KEYS,
        );
        setSocialFieldErrors(mapped);
        if (unmapped.length > 0) {
          setSocialFormError(unmapped.map((item) => item.message).join(' '));
        } else if (Object.keys(mapped).length === 0) {
          setSocialFormError(caught.message || 'Gagal menyimpan.');
        }
      } else {
        const msg = caught instanceof Error ? caught.message : 'Gagal menyimpan.';
        setSocialFormError(msg);
      }
    } finally {
      isSocialSavingRef.current = false;
      setIsSocialSaving(false);
    }
  };

  const handleSocialDelete = (id: number) => {
    if (deletingSocialIdsRef.current.has(id)) {
      return;
    }
    if (!token) {
      toast.error('Sesi admin tidak valid. Silakan login ulang.');
      return;
    }
    showConfirm({
      title: 'Hapus Media Sosial',
      message: 'Hapus tautan media sosial ini?',
      onConfirm: async () => {
        if (deletingSocialIdsRef.current.has(id)) {
          return;
        }
        deletingSocialIdsRef.current.add(id);
        try {
          await deleteFooterSocial(id, token);
          toast.success('Media sosial berhasil dihapus.');
          await reloadSocials();
        } catch (caught) {
          toast.error(caught instanceof Error ? caught.message : 'Gagal menghapus.');
        } finally {
          deletingSocialIdsRef.current.delete(id);
        }
      },
    });
  };

  const { unmapped: unmappedFieldErrors } = partitionValidationErrors(
    fieldErrors,
    MAPPED_SETTINGS_FIELD_KEYS,
  );
  const { hasHomeError, hasFooterError } = classifySettingsErrorTabs(fieldErrors);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Beranda & Footer</h1>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md shadow-sm transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Lihat Situs</span>
          </a>
          <div
            role="tablist"
            aria-label="Bagian pengaturan situs"
            className="inline-flex bg-white rounded-md shadow-sm border border-gray-200 p-1"
          >
            {SITE_SETTINGS_TABS.map((key) => {
              const tabHasError = key === 'home' ? hasHomeError : hasFooterError;
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(node) => {
                    tabButtonRefs.current[key] = node;
                  }}
                  id={`settings-tab-${key}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`settings-panel-${key}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(event) => handleTabKeyDown(key, event)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap px-3 sm:px-4 py-1.5 min-h-[44px] text-sm font-medium rounded ${
                    isActive ? 'bg-primary text-white' : 'text-gray-700'
                  }`}
                >
                  <span>{key === 'home' ? 'Beranda' : 'Footer & Media Sosial'}</span>
                  {tabHasError && (
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[11px] font-bold ${
                        isActive ? 'bg-white text-red-600' : 'bg-red-600 text-white'
                      }`}
                      title="Ada kesalahan validasi pada tab ini"
                      aria-label="Ada kesalahan validasi pada tab ini"
                    >
                      !
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        id={`settings-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${activeTab}`}
        className="space-y-6"
      >
        {isLoading ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-gray-500">Memuat pengaturan...</p>
          </div>
        ) : settingsError ? (
          <div
            role="alert"
            className="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center space-y-4"
          >
            <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="h-7 w-7 text-red-600" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-gray-800">
                Gagal memuat pengaturan situs
              </h2>
              <p className="text-sm text-gray-600">{settingsError}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void reload();
              }}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white font-medium px-5 py-2 rounded-md transition-colors duration-200"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {isDirty && (
              <div
                role="status"
                className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-3"
              >
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800">
                  Ada perubahan yang belum disimpan. Tekan{' '}
                  <span className="font-semibold">Simpan Pengaturan</span> untuk menerapkan perubahan pada Beranda, Brand Footer, dan Kontak Footer.
                </p>
              </div>
            )}

            {unmappedFieldErrors.length > 0 && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3"
              >
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-sm text-red-700 space-y-1">
                  <p className="font-medium">Beberapa pengaturan gagal divalidasi:</p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {unmappedFieldErrors.map((item, index) => (
                      <li key={`${item.key}-${index}`}>{item.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'home' ? (
              <>
                {/* Hero Section */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-6">
                  <h2 className="text-lg font-semibold text-gray-800">Hero Beranda</h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="settings-hero-title" className="block text-sm font-medium text-gray-700 mb-1">Judul Hero</label>
                      <input
                        id="settings-hero-title"
                        type="text"
                        value={heroTitle}
                        onChange={(e) => {
                          setHeroTitle(e.target.value);
                          clearFieldError('home.hero.title');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.hero.title']))}
                      />
                      {renderFieldErrors(fieldErrors['home.hero.title'])}
                    </div>
                    <div>
                      <label htmlFor="settings-hero-subtitle" className="block text-sm font-medium text-gray-700 mb-1">Subjudul</label>
                      <input
                        id="settings-hero-subtitle"
                        type="text"
                        value={heroSubtitle}
                        onChange={(e) => {
                          setHeroSubtitle(e.target.value);
                          clearFieldError('home.hero.subtitle');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.hero.subtitle']))}
                      />
                      {renderFieldErrors(fieldErrors['home.hero.subtitle'])}
                    </div>
                    <div>
                      <label htmlFor="settings-hero-button-text" className="block text-sm font-medium text-gray-700 mb-1">Teks Tombol</label>
                      <input
                        id="settings-hero-button-text"
                        type="text"
                        value={heroButtonText}
                        onChange={(e) => {
                          setHeroButtonText(e.target.value);
                          clearFieldError('home.hero.button_text');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.hero.button_text']))}
                      />
                      {renderFieldErrors(fieldErrors['home.hero.button_text'])}
                    </div>
                    <div>
                      <label htmlFor="settings-hero-button-link" className="block text-sm font-medium text-gray-700 mb-1">Tautan Tombol</label>
                      <select
                        id="settings-hero-button-link"
                        value={heroButtonLink}
                        onChange={(e) => {
                          setHeroButtonLink(e.target.value);
                          clearFieldError('home.hero.button_link');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.hero.button_link']))}
                      >
                        <option value="">Tanpa tautan</option>
                        {PAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      {renderFieldErrors(fieldErrors['home.hero.button_link'])}
                    </div>
                  </div>

                  <SiteImageUploadField
                    label="Gambar Hero"
                    previewSrc={heroImagePreview}
                    previewAlt="Pratinjau hero"
                    file={heroImageFile}
                    inputRef={heroImageInputRef}
                    onChange={(e) => handleImageFileChange('hero', e)}
                    onCancel={() => handleCancelImageChange('hero')}
                    errors={fieldErrors['home.hero.image']}
                  />
                </section>

                {/* Intro Section */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-800">Tentang (Intro)</h2>
                  <div>
                    <label htmlFor="settings-intro-title" className="block text-sm font-medium text-gray-700 mb-1">Judul</label>
                    <input
                      id="settings-intro-title"
                      type="text"
                      value={introTitle}
                      onChange={(e) => {
                        setIntroTitle(e.target.value);
                        clearFieldError('home.intro.title');
                      }}
                      className={getFieldClassName(Boolean(fieldErrors['home.intro.title']))}
                    />
                    {renderFieldErrors(fieldErrors['home.intro.title'])}
                  </div>
                  <div>
                    <label htmlFor="settings-intro-body" className="block text-sm font-medium text-gray-700 mb-1">Isi</label>
                    <textarea
                      id="settings-intro-body"
                      value={introBody}
                      onChange={(e) => {
                        setIntroBody(e.target.value);
                        clearFieldError('home.intro.body');
                      }}
                      rows={5}
                      className={getFieldClassName(Boolean(fieldErrors['home.intro.body']))}
                    />
                    {renderFieldErrors(fieldErrors['home.intro.body'])}
                  </div>
                  <SiteImageUploadField
                    label="Gambar Pendukung"
                    previewSrc={introImagePreview}
                    previewAlt="Pratinjau intro"
                    file={introImageFile}
                    inputRef={introImageInputRef}
                    onChange={(e) => handleImageFileChange('intro', e)}
                    onCancel={() => handleCancelImageChange('intro')}
                    errors={fieldErrors['home.intro.image']}
                  />
                </section>

                {/* Features Section - CRUD */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-gray-800">Keunggulan Temajuk</h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Perubahan pada daftar keunggulan disimpan sebagai draf hingga Anda menekan "Simpan Pengaturan".
                      </p>
                    </div>
                    <button type="button" onClick={() => openFeatureForm(null)}
                      className="inline-flex items-center shrink-0 bg-primary hover:bg-primary-dark text-white px-3 py-1.5 text-sm rounded-md transition-colors">
                      <Plus className="h-4 w-4 mr-1" /> Tambah Keunggulan
                    </button>
                  </div>
                  <div>
                    <label htmlFor="settings-section-title-features" className="block text-sm font-medium text-gray-700 mb-1">Judul Bagian</label>
                    <input
                      id="settings-section-title-features"
                      type="text"
                      value={sectionTitles.features}
                      onChange={(e) => updateSectionTitle('features', e.target.value)}
                      placeholder={DEFAULT_HOME_SECTION_TITLES.features}
                      className={getFieldClassName(Boolean(fieldErrors['home.section_titles.features']))}
                    />
                    {renderFieldErrors(fieldErrors['home.section_titles.features'])}
                  </div>

                  {features.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">Belum ada keunggulan. Klik "Tambah Keunggulan" untuk menambahkan.</p>
                  ) : (
                    <div className="divide-y divide-gray-200">
                      {features.map((feature, index) => (
                        <div key={index} className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 py-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-800">{feature.title}</p>
                            <p className="text-sm text-gray-600 line-clamp-2">{feature.body}</p>
                            {(() => {
                              const iconName = feature.icon ?? '';
                              const iconLabel = getFeatureIconLabel(iconName);
                              const BadgeIcon = iconName ? ICON_COMPONENTS[iconName] : undefined;
                              if (BadgeIcon) {
                                return (
                                  <span className="inline-flex items-center gap-1 mt-1 text-xs bg-gray-100 px-2 py-0.5 rounded">
                                    <BadgeIcon className="h-3 w-3" /> {iconLabel}
                                  </span>
                                );
                              }
                              return iconName ? (
                                <span className="inline-block mt-1 text-xs bg-gray-100 px-2 py-0.5 rounded">{iconLabel}</span>
                              ) : null;
                            })()}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveFeature(index, 'up')}
                              disabled={index === 0}
                              aria-label={`Pindahkan keunggulan "${feature.title || index + 1}" ke atas`}
                              title="Naik"
                              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 py-2 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Naik</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => moveFeature(index, 'down')}
                              disabled={index === features.length - 1}
                              aria-label={`Pindahkan keunggulan "${feature.title || index + 1}" ke bawah`}
                              title="Turun"
                              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 py-2 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Turun</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openFeatureForm(index)}
                              aria-label={`Edit keunggulan "${feature.title || index + 1}"`}
                              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-primary hover:text-primary-dark"
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteFeature(index)}
                              aria-label={`Hapus keunggulan "${feature.title || index + 1}"`}
                              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Transport CTA Section */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-800">Call to Action</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="settings-cta-title" className="block text-sm font-medium text-gray-700 mb-1">Judul</label>
                      <input
                        id="settings-cta-title"
                        type="text"
                        value={ctaTitle}
                        onChange={(e) => {
                          setCtaTitle(e.target.value);
                          clearFieldError('home.transport_cta.title');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.transport_cta.title']))}
                      />
                      {renderFieldErrors(fieldErrors['home.transport_cta.title'])}
                    </div>
                    <div>
                      <label htmlFor="settings-cta-button-text" className="block text-sm font-medium text-gray-700 mb-1">Teks Tombol</label>
                      <input
                        id="settings-cta-button-text"
                        type="text"
                        value={ctaButtonText}
                        onChange={(e) => {
                          setCtaButtonText(e.target.value);
                          clearFieldError('home.transport_cta.button_text');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.transport_cta.button_text']))}
                      />
                      {renderFieldErrors(fieldErrors['home.transport_cta.button_text'])}
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="settings-cta-button-link" className="block text-sm font-medium text-gray-700 mb-1">Tautan Tombol</label>
                      <select
                        id="settings-cta-button-link"
                        value={ctaButtonLink}
                        onChange={(e) => {
                          setCtaButtonLink(e.target.value);
                          clearFieldError('home.transport_cta.button_link');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['home.transport_cta.button_link']))}
                      >
                        <option value="">Tanpa tautan</option>
                        {PAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      {renderFieldErrors(fieldErrors['home.transport_cta.button_link'])}
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="settings-cta-body" className="block text-sm font-medium text-gray-700 mb-1">Isi</label>
                      <textarea
                        id="settings-cta-body"
                        value={ctaBody}
                        onChange={(e) => {
                          setCtaBody(e.target.value);
                          clearFieldError('home.transport_cta.body');
                        }}
                        rows={4}
                        className={getFieldClassName(Boolean(fieldErrors['home.transport_cta.body']))}
                      />
                      {renderFieldErrors(fieldErrors['home.transport_cta.body'])}
                    </div>
                  </div>
                  <SiteImageUploadField
                    label="Gambar"
                    accessibleLabel="Gambar CTA"
                    previewSrc={ctaImagePreview}
                    previewAlt="Pratinjau CTA"
                    file={ctaImageFile}
                    inputRef={ctaImageInputRef}
                    onChange={(e) => handleImageFileChange('cta', e)}
                    onCancel={() => handleCancelImageChange('cta')}
                    errors={fieldErrors['home.transport_cta.image']}
                    extraHint="Gambar CTA hanya ditampilkan pada layar tablet dan desktop (disembunyikan di layar mobile)."
                  />
                </section>

                {/* Home Section Titles */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-800">Judul Bagian Beranda</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {HOME_SECTION_TITLE_FIELDS.map(({ key, fieldKey, label }) => {
                      const fieldId = `settings-section-title-${key}`;
                      return (
                        <div key={key}>
                          <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                          <input
                            id={fieldId}
                            type="text"
                            value={sectionTitles[key]}
                            onChange={(e) => updateSectionTitle(key, e.target.value)}
                            placeholder={DEFAULT_HOME_SECTION_TITLES[key]}
                            className={getFieldClassName(Boolean(fieldErrors[fieldKey]))}
                          />
                          {renderFieldErrors(fieldErrors[fieldKey])}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            ) : (
              <>
                {/* Footer Brand */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-800">Brand Footer</h2>
                  <div>
                    <label htmlFor="settings-footer-brand-text" className="block text-sm font-medium text-gray-700 mb-1">Nama Brand</label>
                    <input
                      id="settings-footer-brand-text"
                      type="text"
                      value={brandText}
                      onChange={(e) => {
                        setBrandText(e.target.value);
                        clearFieldError('footer.brand.brand_text');
                      }}
                      className={getFieldClassName(Boolean(fieldErrors['footer.brand.brand_text']))}
                    />
                    {renderFieldErrors(fieldErrors['footer.brand.brand_text'])}
                  </div>
                  <div>
                    <label htmlFor="settings-footer-brand-tagline" className="block text-sm font-medium text-gray-700 mb-1">Tagline</label>
                    <textarea
                      id="settings-footer-brand-tagline"
                      value={brandTagline}
                      onChange={(e) => {
                        setBrandTagline(e.target.value);
                        clearFieldError('footer.brand.tagline');
                      }}
                      rows={3}
                      className={getFieldClassName(Boolean(fieldErrors['footer.brand.tagline']))}
                    />
                    {renderFieldErrors(fieldErrors['footer.brand.tagline'])}
                  </div>
                </section>

                {/* Contact */}
                <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-800">Kontak</h2>
                  <div>
                    <label htmlFor="settings-footer-contact-address" className="block text-sm font-medium text-gray-700 mb-1">Alamat</label>
                    <textarea
                      id="settings-footer-contact-address"
                      value={contactAddress}
                      onChange={(e) => {
                        setContactAddress(e.target.value);
                        clearFieldError('footer.contact.address');
                      }}
                      rows={2}
                      className={getFieldClassName(Boolean(fieldErrors['footer.contact.address']))}
                    />
                    {renderFieldErrors(fieldErrors['footer.contact.address'])}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="settings-footer-contact-phone" className="block text-sm font-medium text-gray-700 mb-1">Telepon</label>
                      <input
                        id="settings-footer-contact-phone"
                        type="text"
                        value={contactPhone}
                        onChange={(e) => {
                          setContactPhone(e.target.value);
                          clearFieldError('footer.contact.phone');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['footer.contact.phone']))}
                      />
                      {renderFieldErrors(fieldErrors['footer.contact.phone'])}
                    </div>
                    <div>
                      <label htmlFor="settings-footer-contact-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                      <input
                        id="settings-footer-contact-email"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => {
                          setContactEmail(e.target.value);
                          clearFieldError('footer.contact.email');
                        }}
                        className={getFieldClassName(Boolean(fieldErrors['footer.contact.email']))}
                      />
                      {renderFieldErrors(fieldErrors['footer.contact.email'])}
                    </div>
                  </div>
                </section>
              </>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-gray-500">
                Tombol ini menyimpan pengaturan Beranda, Brand Footer, dan Kontak Footer.
              </p>
              <button type="submit" disabled={isSaving}
                className="inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-2 rounded-md transition-colors duration-200 disabled:opacity-60 disabled:cursor-not-allowed">
                <Save className="h-4 w-4 mr-2" />
                {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'footer' && (
          <section className="bg-white rounded-lg shadow-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-800">Media Sosial Footer</h2>
                  <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
                    Tersimpan langsung
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Penambahan, pengubahan, dan penghapusan tautan media sosial langsung tersimpan ke server tanpa perlu menekan "Simpan Pengaturan".
                </p>
              </div>
              <button type="button" onClick={() => openSocialForm(null)}
                className="inline-flex items-center shrink-0 bg-primary hover:bg-primary-dark text-white px-3 py-1.5 text-sm rounded-md transition-colors">
                <Plus className="h-4 w-4 mr-1" /> Tambah Tautan
              </button>
            </div>

            {socialsError && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center">
                <svg className="h-5 w-5 text-red-600 mr-2 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-red-700 text-sm">{socialsError}</span>
              </div>
            )}

            {isLoadingSocials ? (
              <p className="text-gray-500 text-center py-4">Memuat media sosial...</p>
            ) : socials.length === 0 ? (
              <p className="text-gray-500 text-center py-4">Belum ada tautan media sosial.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Platform</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Label</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">URL</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Urutan</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {socials.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2 text-sm font-medium text-gray-800">
                          {getSocialPlatformLabel(s.platform)}
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">{s.label || '-'}</td>
                        <td className="px-3 py-2 text-sm text-gray-700 max-w-[200px] truncate">
                          <SocialUrlCell url={s.url} />
                        </td>
                        <td className="px-3 py-2 text-sm text-gray-700">{s.order}</td>
                        <td className="px-3 py-2 text-sm text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openSocialForm(s)}
                              className="inline-flex min-h-[44px] items-center gap-1 px-2.5 rounded-md text-primary hover:text-primary-dark"
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSocialDelete(s.id)}
                              className="inline-flex min-h-[44px] items-center gap-1 px-2.5 rounded-md text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>

      {SITE_SETTINGS_TABS.filter((tab) => tab !== activeTab).map((tab) => (
        <div
          key={tab}
          id={`settings-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${tab}`}
          hidden
        />
      ))}

      {/* Feature Form Modal */}
      {isFeatureFormOpen && (
        <div
          ref={featureDialogRef}
          className="fixed inset-0 z-40 flex bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feature-form-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeFeatureForm();
            }
          }}
        >
          <div className="m-auto w-full max-w-md max-h-full overflow-y-auto overscroll-contain bg-white rounded-lg shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h3 id="feature-form-title" className="text-lg font-semibold text-gray-800">
                {featureIndex !== null ? 'Edit Keunggulan' : 'Tambah Keunggulan'}
              </h3>
              <button
                type="button"
                onClick={closeFeatureForm}
                aria-label="Tutup"
                className="h-11 w-11 -mr-2 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                saveFeature();
              }}
              className="px-6 py-5 space-y-4"
            >
              <div>
                <label htmlFor="feature-title" className="block text-sm font-medium text-gray-700 mb-1">Judul</label>
                <input
                  id="feature-title"
                  ref={featureTitleInputRef}
                  type="text"
                  value={featureForm.title}
                  onChange={(e) => setFeatureForm({ ...featureForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                />
              </div>
              <div>
                <label htmlFor="feature-body" className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
                <textarea
                  id="feature-body"
                  value={featureForm.body}
                  onChange={(e) => setFeatureForm({ ...featureForm, body: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-transparent"
                />
              </div>
              <div>
                <p id="feature-icon-label" className="block text-sm font-medium text-gray-700 mb-2">
                  Ikon: <span className="font-normal text-gray-600">{getFeatureIconLabel(featureForm.icon)}</span>
                </p>
                <div role="group" aria-labelledby="feature-icon-label" className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {FEATURE_ICONS.map((iconName) => {
                    const Icon = ICON_COMPONENTS[iconName];
                    const iconLabel = getFeatureIconLabel(iconName);
                    const isSelected = featureForm.icon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setFeatureForm({ ...featureForm, icon: iconName })}
                        aria-pressed={isSelected}
                        className={`flex min-h-[44px] items-center justify-center p-3 rounded-lg border-2 transition-all ${
                          isSelected
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50'
                        }`}
                        title={iconLabel}
                        aria-label={iconLabel}
                      >
                        {Icon ? <Icon className="h-5 w-5" aria-hidden="true" /> : <span className="text-xs">{iconLabel}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={closeFeatureForm}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50">Batal</button>
                <button type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-md">Simpan ke Draf</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Social Form Modal */}
      {isSocialFormOpen && (
        <div
          ref={socialDialogRef}
          className="fixed inset-0 z-40 flex bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="social-form-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeSocialForm();
            }
          }}
        >
          <div className="m-auto w-full max-w-md max-h-full overflow-y-auto overscroll-contain bg-white rounded-lg shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h3 id="social-form-title" className="text-lg font-semibold text-gray-800">
                {editingSocialId !== null ? 'Edit Media Sosial' : 'Tambah Media Sosial'}
              </h3>
              <button
                type="button"
                onClick={closeSocialForm}
                disabled={isSocialSaving}
                aria-label="Tutup"
                className="h-11 w-11 -mr-2 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-600 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSocialSubmit} className="px-6 py-5 space-y-4">
              {socialFormError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-sm text-red-700">{socialFormError}</p>
                </div>
              )}
              <div>
                <label htmlFor="social-platform" className="block text-sm font-medium text-gray-700 mb-1">Platform</label>
                <select
                  id="social-platform"
                  ref={socialPlatformSelectRef}
                  value={socialForm.platform}
                  onChange={(e) => {
                    setSocialForm({ ...socialForm, platform: e.target.value as FooterSocialPlatform });
                    clearSocialFieldError('platform');
                  }}
                  className={getFieldClassName(Boolean(socialFieldErrors.platform))}
                >
                  {SOCIAL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{getSocialPlatformLabel(p)}</option>
                  ))}
                </select>
                {renderFieldErrors(socialFieldErrors.platform)}
              </div>
              <div>
                <label htmlFor="social-label" className="block text-sm font-medium text-gray-700 mb-1">Label (opsional)</label>
                <input
                  id="social-label"
                  type="text"
                  value={socialForm.label}
                  onChange={(e) => {
                    setSocialForm({ ...socialForm, label: e.target.value });
                    clearSocialFieldError('label');
                  }}
                  className={getFieldClassName(Boolean(socialFieldErrors.label))}
                  placeholder="cth: IG Visit Temajuk"
                />
                {renderFieldErrors(socialFieldErrors.label)}
              </div>
              <div>
                <label htmlFor="social-url" className="block text-sm font-medium text-gray-700 mb-1">URL</label>
                <input
                  id="social-url"
                  type="url"
                  value={socialForm.url}
                  onChange={(e) => {
                    setSocialForm({ ...socialForm, url: e.target.value });
                    clearSocialFieldError('url');
                  }}
                  className={getFieldClassName(Boolean(socialFieldErrors.url))}
                  placeholder="https://instagram.com/visit.temajuk"
                />
                {renderFieldErrors(socialFieldErrors.url)}
              </div>
              <div>
                <label htmlFor="social-order" className="block text-sm font-medium text-gray-700 mb-1">Urutan</label>
                <input
                  id="social-order"
                  type="number"
                  min="0"
                  value={socialForm.order}
                  onChange={(e) => {
                    setSocialForm({ ...socialForm, order: e.target.value });
                    clearSocialFieldError('order');
                  }}
                  className={getFieldClassName(Boolean(socialFieldErrors.order))}
                />
                {renderFieldErrors(socialFieldErrors.order)}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={closeSocialForm} disabled={isSocialSaving}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed">Batal</button>
                <button type="submit" disabled={isSocialSaving}
                  className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-md disabled:opacity-60 disabled:cursor-not-allowed">
                  {isSocialSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SiteSettingsPage;
