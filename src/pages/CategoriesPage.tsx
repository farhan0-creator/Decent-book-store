import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import type { Category } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { filterCategoriesByTrack, type CategoryTrack } from '../utils/discovery';
import { ProtectedImage } from '../components/ProtectedImage';

const TRACK_TABS: { id: CategoryTrack; label: string }[] = [
  { id: 'all', label: 'All Shelves' },
  { id: 'academic', label: 'SSC, CBSE, NCERT & NEET' },
  { id: 'novels-magazines', label: 'Magazines & Novels' },
  { id: 'general', label: 'Disciplines & Ideas' },
];

export const CategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [track, setTrack] = useState<CategoryTrack>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    applySeo({
      title: 'Book Categories — Explore Genres & Subjects',
      description: 'Browse curated book categories spanning SSC, CBSE, NCERT, NEET, Telangana Education, Indian Magazines, Novels, Psychology, Philosophy, and Science.',
      canonicalPath: '/categories',
    });

    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => {
        setCategories(res.categories);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const visibleCategories = useMemo(
    () => filterCategoriesByTrack(categories, track, query),
    [categories, track, query]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E2DDD3]">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Subject Directory</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            Categories
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
            Navigate the library across state board &amp; competitive preparation, Indian magazines &amp; novels, and timeless disciplines.
          </p>
        </div>

        <div className="w-full lg:w-80 relative">
          <Search className="w-4 h-4 text-[#787268] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter categories (e.g. SSC, NCERT, Fiction)..."
            aria-label="Filter categories"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#E2DDD3] bg-white text-sm text-[#1A1917] placeholder:text-[#787268] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
          />
        </div>
      </div>

      {/* Shelf Track Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-6">
        {TRACK_TABS.map((tab) => {
          const active = track === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTrack(tab.id)}
              className={`min-h-[38px] px-4 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                  : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917] hover:text-[#1A1917]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
          <p className="text-sm text-[#4A463F]">No categories match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setTrack('all');
              setQuery('');
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-[#1F4E46] text-white text-xs font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleCategories.map((cat) => (
            <Link
              key={cat.id}
              to={`/categories/${cat.slug}`}
              className="group bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden hover:shadow-md hover:border-[#B48A3E]/60 transition-all flex flex-col"
            >
              <div className="aspect-[16/9] bg-[#EFECE5] overflow-hidden relative">
                <ProtectedImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1917]/35 via-transparent to-transparent pointer-events-none" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors">
                      {cat.name}
                    </h2>
                    <span className="text-xs text-[#787268] tabular-nums shrink-0">
                      {cat.bookCount ?? 0} {cat.bookCount === 1 ? 'book' : 'books'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#4A463F] leading-relaxed line-clamp-2">
                    {cat.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E46]">
                  Explore Category <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
