import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hero from '../components/Hero';
import SectionTitle from '../components/SectionTitle';
import Testimonial from '../components/Testimonial';
import { useDestinations } from '../hooks/useDestinations';
import { ChevronLeft, ChevronRight, Compass, Search, Send, Star } from 'lucide-react';
import { ClipLoader, PuffLoader } from 'react-spinners';
import { AddReview } from '../types/review';
import type { Banner } from '../types/banner';
import { createReviews } from '../services/reviewsApi';
import { getBannerByMenu } from '../services/bannersApi';
import { useReviews } from '../hooks/useReview';
import { useApiErrorHandler } from '../hooks/useApiErrorHandler';
import { useListQueryCorrection, useListQueryParams } from '../hooks/useListQueryParams';
import dateFormatter from '../utils/dateFormatter';
import { storageUrl } from '../utils/storageUrl';
import {
  REVIEWS_BANNER_FALLBACK,
  REVIEWS_BANNER_MENU,
  resolveBannerDisplay,
} from '../utils/bannerHelpers';
import toast from 'react-hot-toast';
import { ApiError } from '../lib/api';
import { parseRetryAfter } from '../utils/retryAfter';
import {
  REVIEW_FIELD_ORDER,
  REVIEW_NAME_MAX_LENGTH,
  REVIEW_TEXT_MAX_LENGTH,
  reviewFieldErrors,
  reviewValidationErrors,
  type FieldErrors,
  type ReviewField,
} from '../utils/contentFieldLimits';

const ALL_DESTINATIONS = '';

const LIST_FILTERS = { destination: 'option', rating: 'rating' } as const;

/** The element that takes the focus for each form field; Rating focuses its first star. */
const REVIEW_FIELD_ELEMENT_IDS: Record<ReviewField, string> = {
  name: 'name',
  destination_slug: 'destination',
  rating: 'review-rating-1',
  text: 'review',
};

const reviewErrorId = (field: ReviewField) => `review-${field}-error`;

/** The form's reload button for the destination list, shown when the list failed to load. */
const DESTINATION_RELOAD_BUTTON_ID = 'destination-reload';

/**
 * Focuses the first field, in page order, that has a message or an entry in `fallbackFocusIds`,
 * the element that takes the focus for a field whose own control cannot. Returns whether one did.
 */
function focusFirstReviewError(
  errors: FieldErrors,
  fallbackFocusIds: Partial<Record<ReviewField, string>> = {},
): boolean {
  const first = REVIEW_FIELD_ORDER.find((field) => errors[field] || fallbackFocusIds[field]);
  if (!first) return false;
  document.getElementById(fallbackFocusIds[first] ?? REVIEW_FIELD_ELEMENT_IDS[first])?.focus();
  return true;
}

const Reviews: React.FC = () => {

  const listQuery = useListQueryParams(LIST_FILTERS);
  const { search, page, filters } = listQuery;
  const selectedRating = filters.rating ? Number(filters.rating) : undefined;
  const [formName, setFormName] = useState<string>('');
  const [formDestination, setFormDestination] = useState<string>('');
  const [formRating, setFormRating] = useState<number | undefined>(undefined);
  const [formReviews, setFormReviews] = useState<string>('');
  const [isLoadingReview, setIsLoadingReview] = useState<boolean>(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isLoadingBanner, setIsLoadingBanner] = useState<boolean>(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // Absolute end of the 429 countdown, so delayed timers never fall behind real time.
  const [retryDeadline, setRetryDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  // Read at the start of a submit, before React renders the disabled button.
  const isSubmittingRef = useRef(false);
  const retryDeadlineRef = useRef<number | null>(null);
  const handleApiError = useApiErrorHandler();

  const { reload,reviews, meta, isLoading: isLoadingList, error } = useReviews({
    params: {
      search,
      destination: filters.destination || undefined,
      rating: selectedRating,
      page,
      perPage: 4,
    },
  });
  
  const pagination = meta.pagination;

  // The page and loader when a submit finishes, which may differ from the ones it started with.
  const latestList = useRef({ page, reload });
  useEffect(() => {
    latestList.current = { page, reload };
  }, [page, reload]);

  useEffect(() => {
    let isActive = true;

    getBannerByMenu(REVIEWS_BANNER_MENU)
      .then((result) => {
        if (!isActive) return;
        setBanner(result);
      })
      .catch(() => {
        if (!isActive) return;
        setBanner(null);
      })
      .finally(() => {
        if (!isActive) return;
        setIsLoadingBanner(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (retryDeadline === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const remaining = Math.ceil((retryDeadline - Date.now()) / 1000);
      if (remaining > 0) {
        setSecondsLeft(remaining);
        return;
      }

      window.clearInterval(intervalId);
      retryDeadlineRef.current = null;
      setRetryDeadline(null);
      setSecondsLeft(0);
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [retryDeadline]);

  const {
    destinations,
    isLoading: isLoadingDestinations,
    error: destinationsError,
    reload: reloadDestinations,
  } = useDestinations({
    params: { perPage: 50 },
    allPages: true,
  });

  const destinationOptions = useMemo(
    () => destinations.map((destination) => ({
      slug: destination.id,
      title: destination.title,
    })),
    [destinations],
  );

  const { isSettled } = useListQueryCorrection(listQuery, {
    isLoading: isLoadingList,
    error,
    lastPage: pagination.last_page,
    options: {
      destination: isLoadingDestinations || destinationsError
        ? null
        : destinationOptions.map((destination) => destination.slug),
    },
  });
  const isLoading = isLoadingList || !isSettled;
  const isDestinationListReady = !isLoadingDestinations && !destinationsError;
  const destinationPlaceholder = (readyText: string) => {
    if (isLoadingDestinations) return 'Memuat destinasi...';
    if (destinationsError) return 'Destinasi gagal dimuat';
    return readyText;
  };
  const hasActiveFilters = Boolean(search || filters.destination || filters.rating);
  const canGoToPreviousPage = page > 1;
  const canGoToNextPage = page < pagination.last_page;

  const isCountingDown = retryDeadline !== null;

  const clearFieldError = (field: ReviewField) =>
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  /** Aria props and the error border for a form field; only the border color changes. */
  const reviewFieldProps = (field: ReviewField) => ({
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? reviewErrorId(field) : undefined,
    className: `w-full px-4 py-2 rounded-md border-2 ${fieldErrors[field] ? 'border-red-600' : 'border-gray-200'} focus:border-primary focus:outline-none`,
  });

  const reviewFieldMessage = (field: ReviewField) =>
    fieldErrors[field] ? (
      <p id={reviewErrorId(field)} className="text-sm text-red-600 mt-1">
        {fieldErrors[field]}
      </p>
    ) : null;

  const isRetryPending = () =>
    retryDeadlineRef.current !== null && Date.now() < retryDeadlineRef.current;

  const addReviewData = async () => {
    if (isSubmittingRef.current || isRetryPending()) {
      return;
    }

    const clientErrors = reviewFieldErrors({
      name: formName,
      destination_slug: formDestination,
      rating: formRating,
      text: formReviews,
    });
    // Without a destination list the field's placeholder or load error already says why no
    // destination can be picked, and its disabled select cannot take the focus.
    if (!isDestinationListReady) {
      delete clientErrors.destination_slug;
    }
    setFieldErrors(clientErrors);
    const fallbackFocusIds = destinationsError
      ? { destination_slug: DESTINATION_RELOAD_BUTTON_ID }
      : {};
    if (focusFirstReviewError(clientErrors, fallbackFocusIds) || !isDestinationListReady) {
      return;
    }

    isSubmittingRef.current = true;
    setIsLoadingReview(true);
    try {
      const payload: AddReview = {
        name: formName.trim(),
        text: formReviews.trim(),
        rating: Number(formRating),
        destination_slug: formDestination,
      };
      await createReviews(payload);
      toast.success('Ulasan berhasil ditambahkan.');
      setFormName('');
      setFormDestination('');
      setFormRating(undefined);
      setFormReviews('');
      setFieldErrors({});
      // One reload of page 1 with the active filters: moving to page 1 loads it, and on
      // page 1 the URL does not change, so the list is reloaded directly.
      if (latestList.current.page > 1) {
        listQuery.resetPage();
      } else {
        void latestList.current.reload();
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        const { fieldErrors: serverErrors, otherMessages } = reviewValidationErrors(caught.errors);
        if (Object.keys(serverErrors).length > 0 || otherMessages.length > 0) {
          setFieldErrors(serverErrors);
          focusFirstReviewError(serverErrors);
          otherMessages.forEach((message) => toast.error(message));
          return;
        }
      }

      if (caught instanceof ApiError && caught.status === 429) {
        const now = Date.now();
        const seconds = parseRetryAfter(caught.headers.get('Retry-After'), now);
        if (seconds !== null) {
          retryDeadlineRef.current = now + seconds * 1000;
          setRetryDeadline(retryDeadlineRef.current);
          setSecondsLeft(seconds);
        }
      }

      handleApiError(caught);
    } finally {
      isSubmittingRef.current = false;
      setIsLoadingReview(false);
    }
  }


  const destinationFieldProps = reviewFieldProps('destination_slug');
  const bannerDisplay = resolveBannerDisplay(banner, REVIEWS_BANNER_FALLBACK);

  return (
    <div>
      {isLoadingBanner ? (
        <div
          role="status"
          aria-busy="true"
          className="relative h-screen bg-primary-dark"
        >
          <span className="sr-only">Memuat banner ulasan...</span>
        </div>
      ) : (
        <Hero
          title={bannerDisplay.title}
          subtitle={bannerDisplay.subtitle}
          imageUrl={storageUrl(bannerDisplay.imagePath)}
          buttonText="Tulis Ulasan"
          buttonLink="#form-ulasan"
        />
      )}

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12">
            <SectionTitle
              title="Semua Ulasan"
              subtitle="Baca pengalaman pengunjung sebelumnya untuk merencanakan liburan Anda di Temajuk"
              noBottomMargin={true}
            />
            {!isLoading && !error && !hasActiveFilters && pagination.total > 0 && (
              <p className="inline-flex shrink-0 items-center self-start sm:self-auto rounded-full bg-primary-dark px-4 py-1.5 text-sm font-medium text-white">
                {pagination.total} ulasan pengunjung
              </p>
            )}
          </div>

          {/* Search and Filter */}
          <div className="mb-10 mt-6">
            <div className="relative mb-4">
              <input
                id="search-reviews"
                name="search"
                type="text"
                placeholder="Cari ulasan..."
                aria-label="Cari ulasan"
                className="w-full px-4 py-2 pl-10 rounded-md border-2 border-gray-200 focus:border-primary focus:outline-none"
                value={listQuery.searchDraft}
                onChange={(e) => listQuery.setSearchDraft(e.target.value)}
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            </div>

            <div className="flex flex-col md:flex-row md:flex-wrap gap-4 items-center">
              <div className="w-full md:w-auto md:flex-1 md:min-w-64 flex items-center gap-2">
                <select
                  id="destination-filter"
                  name="destination"
                  aria-label="Filter destinasi"
                  className="w-full px-4 py-2 rounded-md border-2 border-gray-200 bg-white focus:border-primary focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                  value={filters.destination}
                  disabled={!isDestinationListReady}
                  onChange={(event) => listQuery.setFilter('destination', event.target.value)}
                >
                  <option value={ALL_DESTINATIONS}>{destinationPlaceholder('Semua Destinasi')}</option>
                  {destinationOptions.map((destination) => (
                    <option key={destination.slug} value={destination.slug}>
                      {destination.title}
                    </option>
                  ))}
                </select>
                {destinationsError && (
                  <button
                    type="button"
                    className="shrink-0 px-3 py-2 rounded-md border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    onClick={() => void reloadDestinations()}
                  >
                    Muat ulang
                  </button>
                )}
              </div>

              <div className="w-full md:w-auto md:shrink-0 flex items-center">
                <span className="mr-4 text-gray-700">Rating:</span>
                <div className="flex flex-wrap gap-2">
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      aria-label={`Filter rating ${rating} bintang`}
                      aria-pressed={selectedRating === rating}
                      className={`w-11 h-11 flex items-center justify-center rounded-full ${
                        selectedRating === rating ? 'bg-primary text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      }`}
                      // A second click on the active rating clears the filter.
                      onClick={() => listQuery.setFilter('rating', selectedRating === rating ? '' : String(rating))}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="w-full md:w-auto md:shrink-0 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors duration-200 mt-2 md:mt-0"
                onClick={listQuery.reset}
              >
                Reset Filter
              </button>
            </div>
          </div>

          {isLoading && (
          <div className="text-center py-8">
              <div className="flex justify-center">
                <PuffLoader
                  color={"#4B5563"}
                  loading={isLoading}
                  size={40}
                  className="mb-6"
                />
              </div>
            <p className="text-gray-500 text-lg">Memuat ulasan...</p>
          </div>
          )}

          {!isLoading && error && (
          <div className="text-center py-8">
            <p className="text-red-600 text-lg">{error}</p>
          </div>
          )}

          {/* Reviews Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {!isLoading && !error && reviews.length > 0 && (
            reviews.map((review) => (
              <Testimonial
                key={review.id}
                name={review.name}
                date={dateFormatter(review.created_at)}
                rating={review.rating}
                text={review.text}
                destination={review.destination}
              />
            ))
          )}
          </div>

          {!isLoading && !error && reviews.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                {hasActiveFilters ? 'Ulasan tidak ditemukan' : 'Tidak ada data ulasan'}
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                {hasActiveFilters ? 'Coba ubah kata kunci pencarian atau filter destinasi maupun rating untuk menemukan ulasan lain.' : 'Tambahkan ulasan melalui formulir di bawah ini'}
              </p>
            </div>
          )}

        
          {!isLoading && !error && pagination.total > 0 && (
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-gray-600">
              Menampilkan {pagination.from ?? 0}-{pagination.to ?? 0} dari {pagination.total} ulasan
            </p>

            {pagination.last_page > 1 && (
              <nav aria-label="Paginasi ulasan" className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => listQuery.goToPage(page - 1)}
                  disabled={!canGoToPreviousPage}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </button>
                {/* On narrow screens the page count takes its own row below the buttons. */}
                <span className="order-last basis-full md:order-none md:basis-auto min-w-28 text-center text-sm text-gray-700">
                  Halaman {pagination.current_page} dari {pagination.last_page}
                </span>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => listQuery.goToPage(page + 1)}
                  disabled={!canGoToNextPage}
                >
                  Berikutnya
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>
          )}
      </div>
      </section>


      {/* Submit Review Section */}
      <section id="form-ulasan" className="py-16 bg-gray-50 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionTitle
            title="Bagikan Pengalaman Anda"
            subtitle="Ceritakan pengalaman Anda saat mengunjungi Temajuk"
            center={true}
          />

          <div className="max-w-2xl mx-auto mt-8">
            <form onSubmit={(e)=> {
              e.preventDefault();
              addReviewData();
            }} className="bg-white p-6 rounded-lg shadow-md">
              <div className="mb-4">
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                  Nama
                </label>
                <input
                  type="text"
                  id="name"
                  placeholder="Nama Anda"
                  maxLength={REVIEW_NAME_MAX_LENGTH}
                  {...reviewFieldProps('name')}
                  value={formName}
                  onChange={(event) => {
                    setFormName(event.target.value);
                    clearFieldError('name');
                  }}
                />
                {reviewFieldMessage('name')}
              </div>

              <div className="mb-4">
                <label htmlFor="destination" className="block text-sm font-medium text-gray-700 mb-1">
                  Destinasi
                </label>
                <select
                  id="destination"
                  {...destinationFieldProps}
                  className={`${destinationFieldProps.className} bg-white disabled:bg-gray-100 disabled:cursor-not-allowed`}
                  value={formDestination}
                  disabled={!isDestinationListReady}
                  onChange={(event) => {
                    setFormDestination(event.target.value);
                    clearFieldError('destination_slug');
                  }}
                >
                  <option value="">{destinationPlaceholder('Pilih Destinasi')}</option>
                  {destinationOptions.map((destination) => (
                    <option key={destination.slug} value={destination.slug}>
                      {destination.title}
                    </option>
                  ))}
                </select>
                {destinationsError && (
                  <div role="alert" className="mt-1 flex items-center gap-3 text-sm text-red-600">
                    <p>Daftar destinasi gagal dimuat.</p>
                    <button
                      id={DESTINATION_RELOAD_BUTTON_ID}
                      type="button"
                      className="font-medium text-primary underline hover:text-primary-dark"
                      onClick={() => void reloadDestinations()}
                    >
                      Muat ulang
                    </button>
                  </div>
                )}
                {reviewFieldMessage('destination_slug')}
              </div>

              <div className="mb-4">
                <span id="review-rating-label" className="block text-sm font-medium text-gray-700 mb-1">
                  Rating
                </span>
                <div
                  role="group"
                  aria-labelledby="review-rating-label"
                  aria-describedby={fieldErrors.rating ? reviewErrorId('rating') : undefined}
                  className="flex space-x-2"
                >
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      id={`review-rating-${rating}`}
                      type="button"
                      aria-label={`${rating} bintang`}
                      aria-pressed={formRating === rating}
                      onClick={() => {
                        setFormRating(rating);
                        clearFieldError('rating');
                      }}
                      className="w-11 h-11 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500"
                    >
                      <Star className={`h-6 w-6 ${formRating && rating <= formRating ? 'text-amber-700 fill-current' : 'text-gray-500'}`} />
                    </button>
                  ))}
                </div>
                {reviewFieldMessage('rating')}
                {formRating && formRating > 0 ? (
                  <p className="text-sm text-gray-600 mt-2">Rating: {formRating} bintang</p>
                ) : ''}
              </div>

              <div className="mb-4">
                <label htmlFor="review" className="block text-sm font-medium text-gray-700 mb-1">
                  Ulasan
                </label>
                <textarea
                  id="review"
                  rows={5}
                  placeholder="Ceritakan pengalaman Anda..."
                  maxLength={REVIEW_TEXT_MAX_LENGTH}
                  {...reviewFieldProps('text')}
                  value={formReviews}
                  onChange={(event) => {
                    setFormReviews(event.target.value);
                    clearFieldError('text');
                  }}
                ></textarea>
                <div className="flex justify-between gap-4">
                  <div>{reviewFieldMessage('text')}</div>
                  {/* The length maxLength limits: UTF-16 code units, like the browser counts. */}
                  <p className="text-sm text-gray-500 mt-1 shrink-0">
                    {formReviews.length}/{REVIEW_TEXT_MAX_LENGTH}
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoadingReview || isCountingDown}
                className="inline-flex items-center bg-primary hover:bg-primary-dark text-white font-medium px-6 py-3 rounded-md shadow transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingReview ?
                <>
                  <ClipLoader
                    color={"#ffffff"}
                    loading={isLoadingReview}
                    size={20}
                    className="mr-2"
                  />
                  <span>Mengunggah...</span>
                </>
                :
                isCountingDown ?
                <span>Tunggu {secondsLeft} detik</span>
                :
                <>
                  <Send className="mr-2 h-5 w-5" />
                  Kirim Ulasan
                </>
                }
              </button>
              {/* Always rendered, so screen readers hear the countdown when it starts. */}
              <p role="status" className={isCountingDown ? 'text-sm text-gray-600 mt-2' : undefined}>
                {isCountingDown
                  ? `Terlalu banyak ulasan terkirim. Silakan tunggu ${secondsLeft} detik sebelum mengirim lagi.`
                  : ''}
              </p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Reviews;
