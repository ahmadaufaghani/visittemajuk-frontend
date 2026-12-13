import React, { useEffect, useState } from 'react';
import Hero from '../components/Hero';
import SectionTitle from '../components/SectionTitle';
import Card from '../components/Card';
import { useDestinations } from '../hooks/useDestinations';
import { useListQueryCorrection, useListQueryParams } from '../hooks/useListQueryParams';
import { storageUrl } from '../utils/storageUrl';
import { ChevronLeft, ChevronRight, Search, Compass } from 'lucide-react';
import { PuffLoader } from 'react-spinners';
import { Banner } from '../types/banner';
import { ApiError } from '../lib/api';
import { getDestinationBanner } from '../services/destinationsApi';

const LIST_FILTERS = { category: 'option' } as const;

const Destinations: React.FC = () => {
  const listQuery = useListQueryParams(LIST_FILTERS);
  const { search, page, filters } = listQuery;
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isEmptyBanner, setIsEmptyBanner] = useState<boolean>(false);
  
  const { destinations, meta, isLoading: isLoadingList, error } = useDestinations({
    params: {
      search,
      category: filters.category,
      page,
      perPage: 9,
    },
  });

  const categories = meta.filters.categories;
  const pagination = meta.pagination;
  const { isSettled } = useListQueryCorrection(listQuery, {
    isLoading: isLoadingList,
    error,
    lastPage: pagination.last_page,
    options: { category: isLoadingList || error ? null : categories },
  });
  const isLoading = isLoadingList || !isSettled;
  const hasActiveFilters = Boolean(search || filters.category);
  const canGoToPreviousPage = page > 1;
  const canGoToNextPage = page < pagination.last_page;

  useEffect(()=> {
    getDestinationBanner()
        .then(res => {
          if(res.length === 0) {
            setIsEmptyBanner(true);
          }
          const [banner] = res;
          setBanner(banner);
        })
        .catch(err => {
          setIsEmptyBanner(true);
          if(err instanceof ApiError) {
            console.error(err.errors);
          }
        });
  },[])

  return (
    <div>
      <Hero
        title={banner?.title ? banner.title : !isEmptyBanner ? "Memuat judul..." : "Judul tidak tersedia"}
        subtitle={banner?.description ? banner.description : !isEmptyBanner ? "Memuat deskripsi..." : "Deskripsi tidak tersedia"}
        imageUrl={storageUrl(banner?.image)}
      />

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionTitle
            title="Semua Destinasi"
            subtitle="Temukan berbagai destinasi wisata menarik di Temajuk"
          />

          {/* Search and Filter */}
          <div className="mb-10 mt-6 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-1/3">
              <input
                id="search-destinations"
                name="search"
                type="text"
                placeholder="Cari destinasi..."
                className="w-full px-4 py-2 pl-10 rounded-md border-2 border-gray-200 focus:border-primary focus:outline-none"
                value={listQuery.searchDraft}
                onChange={(e) => listQuery.setSearchDraft(e.target.value)}
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            </div>

            <div className="w-full md:w-auto">
              <select
                id="category-destinations"
                name="category"
                className="w-full md:w-auto px-4 py-2 rounded-md border-2 border-gray-200 bg-white focus:border-primary focus:outline-none"
                value={filters.category}
                onChange={(e) => listQuery.setFilter('category', e.target.value)}
              >
                <option value="">Semua Kategori</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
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
              <p className="text-gray-500 text-lg">Memuat destinasi...</p>
            </div>
          )}

          {!isLoading && error && (
            <div className="text-center py-8">
              <p className="text-red-600 text-lg">{error}</p>
            </div>
          )}

          {!isLoading && !error && destinations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {destinations.map((destination) => (
                <Card
                  key={destination.id}
                  id={destination.id}
                  title={destination.title}
                  description={destination.description}
                  imageUrl={storageUrl(destination.image)}
                  link="/destinasi"
                  category={destination.category}
                  price={destination.price}
                />
              ))}
            </div>
          ) : null}

          {!isLoading && !error && destinations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                {hasActiveFilters
                  ? 'Tidak ada destinasi yang sesuai'
                  : 'Belum ada destinasi wisata yang terdaftar'}
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                {hasActiveFilters
                  ? 'Coba ubah kata kunci pencarian atau filter kategori untuk menemukan destinasi lain.'
                  : 'Destinasi wisata di Temajuk belum tersedia saat ini. Silakan kembali lagi nanti!'}
              </p>
            </div>
          )}

          {!isLoading && !error && pagination.total > 0 && (
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-sm text-gray-600">
                Menampilkan {pagination.from ?? 0}-{pagination.to ?? 0} dari {pagination.total} destinasi
              </p>

              {pagination.last_page > 1 && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-300 px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => listQuery.goToPage(page - 1)}
                    disabled={!canGoToPreviousPage}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </button>
                  <span className="min-w-28 text-center text-sm text-gray-700">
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
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Destinations;
