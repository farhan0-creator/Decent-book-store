import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Book, Category } from '../types';
import { apiFetch, trackAnalyticsEvent } from '../utils/api';
import { applySeo } from '../utils/seo';
import { filterAndSortBooks, type SortMode } from '../utils/discovery';
import { BookCard } from '../components/BookCard';

export const DiscoverPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [selectedTopic, setSelectedTopic] = useState(searchParams.get('topic') || 'all');
  const [featuredOnly, setFeaturedOnly] = useState(searchParams.get('featured') === '1');
  const [sort, setSort] = useState<SortMode>((searchParams.get('sort') as SortMode) || 'newest');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [activeBookId, setActiveBookId] = useState<number | null>(null);

  useEffect(() => {
    applySeo({
      title: 'Discover Books — Browse All Titles, Authors & Topics',
      description: 'Search and filter books by genre, author, topic, and curiosity across the Decent Book Store catalog.',
      canonicalPath: '/discover',
      noindex: Boolean(searchParams.toString()),
    });

    let mounted = true;
    Promise.all([
      apiFetch<{ books: Book[] }>('/api/books'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
    ])
      .then(([booksRes, catsRes]) => {
        if (mounted) {
          setBooks(booksRes.books);
          setCategories(catsRes.categories);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || 'Unable to load catalog.');
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category');
    const featParam = searchParams.get('featured');
    const sortParam = searchParams.get('sort') as SortMode | null;
    if (qParam !== null) setQuery(qParam);
    if (catParam !== null) setSelectedCategory(catParam);
    if (featParam !== null) setFeaturedOnly(featParam === '1');
    if (sortParam) setSort(sortParam);
  }, [searchParams]);

  const allTopics = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => b.topics.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [books]);

  const filteredBooks = useMemo(
    () =>
      filterAndSortBooks(books, {
        query,
        categorySlug: selectedCategory,
        topic: selectedTopic,
        featuredOnly,
        sort,
      }),
    [books, query, selectedCategory, selectedTopic, featuredOnly, sort]
  );

  const handleSearchBlurOrSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (query.trim()) {
      trackAnalyticsEvent({
        eventType: 'search',
        path: '/discover',
        searchTerm: query.trim(),
      });
    }
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedTopic('all');
    setFeaturedOnly(false);
    setSort('newest');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Catalog Explorer</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          Discover Books
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
          Search across titles, authors, and ideas. Tap or hover any cover to inspect its overview before opening its full page.
        </p>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
        <form onSubmit={handleSearchBlurOrSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#787268] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="discover-search" className="sr-only">
              Search books by title, author, or topic
            </label>
            <input
              id="discover-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by book title, author, or topic..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm text-[#1A1917] placeholder:text-[#787268] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            <label htmlFor="discover-category" className="sr-only">Filter by genre</label>
            <select
              id="discover-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm text-[#1A1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
            >
              <option value="all">All Genres</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <label htmlFor="discover-topic" className="sr-only">Filter by subject</label>
            <select
              id="discover-topic"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm text-[#1A1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
            >
              <option value="all">All Topics</option>
              {allTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFECE5]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFeaturedOnly((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                featuredOnly
                  ? 'bg-[#1F4E46] text-white border-[#1F4E46]'
                  : 'bg-[#F8F6F1] text-[#4A463F] border-[#E2DDD3] hover:text-[#1A1917]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Featured Only</span>
            </button>

            <label htmlFor="discover-sort" className="sr-only">Sort books</label>
            <select
              id="discover-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917]"
            >
              <option value="newest">Recently Added</option>
              <option value="alphabetical">Alphabetical (A–Z)</option>
              <option value="popular">Most Explored</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            {(query || selectedCategory !== 'all' || selectedTopic !== 'all' || featuredOnly) && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#787268] hover:text-[#1A1917] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[#787268] tabular-nums">
              {filteredBooks.length} {filteredBooks.length === 1 ? 'book' : 'books'}
            </span>
            <div className="flex items-center p-0.5 bg-[#EFECE5] rounded-lg border border-[#E2DDD3]">
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                aria-label="Grid layout"
                aria-pressed={layoutMode === 'grid'}
                className={`min-w-[36px] min-h-[34px] rounded-md flex items-center justify-center transition-colors ${
                  layoutMode === 'grid' ? 'bg-white text-[#1A1917] shadow-xs' : 'text-[#787268]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('list')}
                aria-label="List layout"
                aria-pressed={layoutMode === 'list'}
                className={`min-w-[36px] min-h-[34px] rounded-md flex items-center justify-center transition-colors ${
                  layoutMode === 'list' ? 'bg-white text-[#1A1917] shadow-xs' : 'text-[#787268]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
          <p className="text-sm text-[#B91C1C]">{error}</p>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-12 text-center">
          <h2 className="font-serif text-xl font-semibold text-[#1A1917]">No matching books found</h2>
          <p className="mt-2 text-sm text-[#4A463F]">
            Try clearing one of your filters or searching a broader topic.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#173B35]"
          >
            Clear All Filters
          </button>
        </div>
      ) : layoutMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-7">
          {filteredBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              variant="grid"
              activeBookId={activeBookId}
              onActivate={setActiveBookId}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBooks.map((book) => (
            <BookCard key={book.id} book={book} variant="list" />
          ))}
        </div>
      )}
    </div>
  );
};
