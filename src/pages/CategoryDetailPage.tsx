import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Book, Category } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { filterAndSortBooks, type SortMode } from '../utils/discovery';
import { BookCard } from '../components/BookCard';
import { ProtectedImage } from '../components/ProtectedImage';

export const CategoryDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<SortMode>('newest');
  const [activeBookId, setActiveBookId] = useState<number | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ category: Category; books: Book[] }>(`/api/categories/${slug}`)
      .then((res) => {
        setCategory(res.category);
        setBooks(res.books);
        setLoading(false);
        applySeo({
          title: `${res.category.name} Books`,
          description: res.category.description,
          canonicalPath: `/categories/${res.category.slug}`,
          ogImage: res.category.imageUrl,
          schema: [
            {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              name: `${res.category.name} Books — Decent Book Store`,
              description: res.category.description,
              url: `${window.location.origin}/categories/${res.category.slug}`,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
                { '@type': 'ListItem', position: 2, name: 'Categories', item: `${window.location.origin}/categories` },
                { '@type': 'ListItem', position: 3, name: res.category.name, item: window.location.href },
              ],
            },
          ],
        });
      })
      .catch((err) => {
        setError(err.message || 'Category not found.');
        setLoading(false);
      });
  }, [slug]);

  const sortedBooks = useMemo(
    () => filterAndSortBooks(books, { sort }),
    [books, sort]
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-40 w-full bg-[#EFECE5] rounded-2xl animate-pulse mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[3/4] bg-[#EFECE5] rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !category) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold">Category Not Found</h1>
        <p className="mt-2 text-sm text-[#4A463F]">{error}</p>
        <Link to="/categories" className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm">
          <ArrowLeft className="w-4 h-4" /> All Categories
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#787268] mb-6">
        <Link to="/" className="hover:text-[#1A1917]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/categories" className="hover:text-[#1A1917]">Categories</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#1A1917] font-medium">{category.name}</span>
      </nav>

      {/* Editorial Category Banner */}
      <div className="mb-10 rounded-2xl overflow-hidden border border-[#E2DDD3] bg-white grid grid-cols-1 md:grid-cols-12 shadow-xs">
        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#787268] tabular-nums">
              {books.length} {books.length === 1 ? 'Book' : 'Books'} Available
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1.5">
              {category.name}
            </h1>
            <p className="mt-3 text-base text-[#4A463F] max-w-2xl leading-relaxed">
              {category.description}
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#787268]">Sort volumes:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'newest' as SortMode, label: 'Featured' },
                { id: 'alphabetical' as SortMode, label: 'A–Z' },
                { id: 'price-asc' as SortMode, label: 'Price: Low–High' },
                { id: 'popular' as SortMode, label: 'Most Explored' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSort(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    sort === opt.id
                      ? 'bg-[#1F4E46] text-white'
                      : 'bg-[#F8F6F1] text-[#4A463F] hover:text-[#1A1917]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="md:col-span-4 aspect-[16/9] md:aspect-auto bg-[#EFECE5] overflow-hidden relative">
          <ProtectedImage
            src={category.imageUrl}
            alt={category.name}
            fallbackTitle={category.name}
            eager
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-transparent to-black/10 pointer-events-none" />
        </div>
      </div>

      {sortedBooks.length === 0 ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
          <p className="text-sm text-[#4A463F]">No books have been cataloged in this category yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-7">
          {sortedBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              activeBookId={activeBookId}
              onActivate={setActiveBookId}
            />
          ))}
        </div>
      )}
    </div>
  );
};
