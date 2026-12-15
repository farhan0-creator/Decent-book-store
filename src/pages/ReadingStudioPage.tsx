import React, { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import type { Book } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { useBag } from '../context/BagContext';
import { CodOrderModal } from '../components/CodOrderModal';
import { StudioSpineShelf } from '../components/studio/StudioSpineShelf';

export const ReadingStudioPage: React.FC = () => {
  const { totalCount, openDrawer } = useBag();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [orderBook, setOrderBook] = useState<Book | null>(null);

  useEffect(() => {
    applySeo({
      title: 'Interactive Spine Shelf — Decent Book Store',
      description:
        'Browse 10th TG SSC, CBSE, NCERT, NEET, Telangana editions, and Indian novels on a realistic 3D walnut spine shelf.',
      canonicalPath: '/studio',
    });

    let mounted = true;
    apiFetch<{ books: Book[] }>('/api/books?sort=popular')
      .then((res) => {
        if (!mounted) return;
        const published = (res.books || []).filter((b) => b.isPublished);
        setBooks(published);
        setSelectedBook(published[0] || null);
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || 'Unable to load books for the Spine Shelf.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-24 rounded-2xl bg-[#EFECE5] animate-pulse" />
        <div className="h-[460px] rounded-2xl bg-[#EFECE5] animate-pulse" />
      </div>
    );
  }

  if (error || books.length === 0 || !selectedBook) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1917]">
          Interactive Spine Shelf
        </h1>
        <p className="mt-3 text-sm text-[#4A463F]">
          {error || 'No books are currently available in the catalog.'}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Studio Spine Shelf Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#1F4E46]">
            Interactive Bookshelf
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            Interactive Spine Shelf
          </h1>
          <p className="mt-2 text-sm text-[#4A463F] max-w-2xl leading-relaxed">
            Pull any spine from the walnut cabinet to preview its cover image, book name, and price—then open straight into the buying page.
          </p>
        </div>

        <button
          type="button"
          onClick={openDrawer}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start md:self-auto whitespace-nowrap shadow-sm cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Reading Bag ({totalCount})</span>
        </button>
      </header>

      <StudioSpineShelf
        books={books}
        selectedBookId={selectedBook.id}
        onBuyCod={setOrderBook}
      />

      <CodOrderModal book={orderBook} open={Boolean(orderBook)} onClose={() => setOrderBook(null)} />
    </div>
  );
};
