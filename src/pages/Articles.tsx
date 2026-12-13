import React, { useEffect, useState } from 'react';
import Hero from '../components/Hero';
import Card from '../components/Card';
import { ChevronLeft, ChevronRight, Compass, Search } from 'lucide-react';
import { PuffLoader } from 'react-spinners';
import { useListQueryCorrection, useListQueryParams } from '../hooks/useListQueryParams';
import { storageUrl } from '../utils/storageUrl';
import { useApiErrorHandler } from '../hooks/useApiErrorHandler';
import { ApiError } from '../lib/api';
import { Banner } from '../types/banner';
import { useArticles } from '../hooks/useArticles';
import { getArticleBanner } from '../services/articlesApi';
import SectionTitle from '../components/SectionTitle';
import dateFormatter from '../utils/dateFormatter';
import { generateShortDescriptionFromHTML } from '../utils/generateShortDescriptionFromHTML';

const LIST_FILTERS = { sort: 'sort' } as const;

const Articles: React.FC = () => {
  const listQuery = useListQueryParams(LIST_FILTERS);
  const { search, page, filters } = listQuery;
  const handleApiError = useApiErrorHandler();
  const [banner, setBanner] = useState<Banner | null>(null);
  const [isEmptyBanner, setIsEmptyBanner] = useState<boolean>(false);

  const {articles, meta, isLoading : isLoadingList, error} = useArticles({ 
    params: {
      search,
      sort: filters.sort,
      page,
      perPage: 9,
    }});
  
  const pagination = meta.pagination;
  const { isSettled } = useListQueryCorrection(listQuery, {
    isLoading: isLoadingList,
    error,
    lastPage: meta.pagination.last_page,
  });
  const isLoadingArticle = isLoadingList || !isSettled;
  const hasActiveFilters = Boolean(search || filters.sort);
  const canGoToPreviousPage = page > 1;
  const canGoToNextPage = page < meta.pagination.last_page;

  useEffect(()=> {
    getArticleBanner()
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
        handleApiError(err);
      }
    });
  },[]);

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
            title="Artikel Terbaru"
            subtitle="Jangan lewatkan artikel-artikel terbaru terkait tempat wisata Temajuk"
          />

          {/* Search and Filter */}
          <div className="mb-10 mt-6 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-1/3">
              <input
                id="search-article"
                name="search"
                type="text"
                placeholder="Cari artikel..."
                className="w-full px-4 py-2 pl-10 rounded-md border-2 border-gray-200 focus:border-primary focus:outline-none"
                value={listQuery.searchDraft}
                onChange={(e) => listQuery.setSearchDraft(e.target.value)}
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            </div>

            <div className="w-full md:w-auto">
              <select
                id="sort-article"
                name="category"
                className="w-full md:w-auto px-4 py-2 rounded-md border-2 border-gray-200 focus:border-primary focus:outline-none"
                value={filters.sort}
                onChange={(e) => listQuery.setFilter('sort', e.target.value)}
              >
                <option value="">Semua Kategori</option>
                {["latest","oldest"].map((sort) => (
                  <option key={sort} value={sort}>
                    {sort === "latest" ? "Terbaru" : "Terlama"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          
          {isLoadingArticle && (
          <div className="text-center py-8">
            <div className="flex justify-center">
              <PuffLoader
                color={"#4B5563"}
                loading={isLoadingArticle}
                size={40}
                className="mb-6"
              />
            </div>
            <p className="text-gray-500 text-lg">Memuat artikel...</p>
          </div>
          )}

          {!isLoadingArticle && error && (
          <div className="text-center py-8">
            <p className="text-red-600 text-lg">{error}</p>
          </div>
          )}


          {/* Article Grid */}
          {!isLoadingArticle && !error && articles && articles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {articles.map((item) => (
                <Card
                  key={item.id}
                  id={String(item.slug)}
                  title={item.title}
                  description={generateShortDescriptionFromHTML(item.content)}
                  imageUrl={storageUrl(item.image)}
                  link="/artikel"
                  category={item.user}
                  price={dateFormatter(item.date)}
                />
              ))}
            </div>
          ) : <></>}

          {!isLoadingArticle && !error && articles.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
                <Compass className="h-10 w-10 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                {hasActiveFilters ? 'Artikel tidak ditemukan' : "Tidak ada data artikel"}
              </h3>
              <p className="text-gray-500 text-center max-w-md">
                {hasActiveFilters ? 'Coba ubah kata kunci pencarian atau filter kategori untuk menemukan artikel lain.': "Tambahkan data artikel melalui halaman admin"}
              </p>
            </div>
          )}

          {!isLoadingArticle && !error && pagination.total > 0 && (
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-gray-600">
              Menampilkan {pagination.from ?? 0}-{pagination.to ?? 0} dari {pagination.total} artikel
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

export default Articles;