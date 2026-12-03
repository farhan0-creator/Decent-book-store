import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Banknote, ShoppingBag, Shuffle } from 'lucide-react';
import type { Book } from '../../types';
import { getSpinePalette, sortShelfBooks, type ShelfSortMode } from '../../utils/studioLogic';
import { useBag } from '../../context/BagContext';
import { ProtectedImage } from '../ProtectedImage';

interface StudioSpineShelfProps {
  books: Book[];
  selectedBookId: number;
  onInspectInWorkbench: (book: Book) => void;
  onBuyCod: (book: Book) => void;
}

export const StudioSpineShelf: React.FC<StudioSpineShelfProps> = ({
  books,
  selectedBookId,
  onInspectInWorkbench,
  onBuyCod,
}) => {
  const { addToBag, isInBag } = useBag();
  const [sortMode, setSortMode] = useState<ShelfSortMode>('board');
  const [boardFilter, setBoardFilter] = useState<string>('all');
  const [pulledBookId, setPulledBookId] = useState<number>(selectedBookId);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const visibleSpines = useMemo(() => {
    const filtered =
      boardFilter === 'all'
        ? books
        : books.filter((b) => b.categorySlug === boardFilter);
    const sorted = sortShelfBooks(filtered, sortMode);
    if (shuffleSeed === 0) return sorted.slice(0, 18);
    return [...sorted]
      .sort((a, b) => ((a.id * 37 + shuffleSeed * 13) % 97) - ((b.id * 37 + shuffleSeed * 13) % 97))
      .slice(0, 18);
  }, [books, boardFilter, sortMode, shuffleSeed]);

  const pulledBook =
    visibleSpines.find((b) => b.id === pulledBookId) || visibleSpines[0] || books[0];

  return (
    <div className="space-y-6">
      {/* Shelf Toolbar */}
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { slug: 'all', label: 'All Spines' },
            { slug: 'ssc-books', label: '10th TG SSC' },
            { slug: 'cbse-books', label: 'CBSE' },
            { slug: 'ncert-books', label: 'NCERT' },
            { slug: 'neet-books', label: 'NEET' },
            { slug: 'telangana-education-books', label: 'Telangana' },
            { slug: 'indian-novels', label: 'Novels' },
          ].map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => {
                setBoardFilter(item.slug);
                setShuffleSeed(0);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                boardFilter === item.slug
                  ? 'bg-[#1F4E46] text-white'
                  : 'bg-[#F8F6F1] text-[#4A463F] hover:text-[#1A1917]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="shelf-sort-select" className="text-xs text-[#787268]">
            Arrange by
          </label>
          <select
            id="shelf-sort-select"
            value={sortMode}
            onChange={(e) => {
              setShuffleSeed(0);
              setSortMode(e.target.value as ShelfSortMode);
            }}
            className="min-h-[36px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium text-[#1A1917]"
          >
            <option value="board">Board Priority</option>
            <option value="popular">Most Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="title">Title A–Z</option>
          </select>

          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 1)}
            className="min-h-[36px] px-3 rounded-lg border border-[#E2DDD3] bg-white hover:border-[#1F4E46] text-xs font-medium text-[#1A1917] inline-flex items-center gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#1F4E46]" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {/* Tactile Interactive Wooden Shelf */}
      <div className="rounded-2xl border border-[#DDD6C8] editorial-dark-stage p-5 sm:p-8 shadow-xl overflow-hidden">
        <p className="text-xs uppercase tracking-[0.18em] text-[#D7C39A] mb-5">
          Interactive Spine Rack · Click any spine to pull it forward
        </p>

        <div className="flex items-end gap-1.5 sm:gap-2.5 overflow-x-auto pb-2 pt-6 min-h-[280px] border-b-[10px] border-[#5D4127] shadow-[0_12px_20px_-8px_rgba(0,0,0,0.45)]">
          {visibleSpines.map((book, idx) => {
            const palette = getSpinePalette(book);
            const isPulled = pulledBook?.id === book.id;
            const heights = [220, 240, 210, 232, 248, 216];
            const widths = [44, 52, 46, 56, 48, 50];
            const h = heights[idx % heights.length];
            const w = widths[idx % widths.length];

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => setPulledBookId(book.id)}
                aria-label={`Pull ${book.title} spine from shelf`}
                aria-pressed={isPulled}
                style={{
                  height: `${h}px`,
                  width: `${w}px`,
                  backgroundColor: palette.bg,
                  color: palette.text,
                  transform: isPulled ? 'translateY(-18px) rotate(-2deg) scale(1.04)' : undefined,
                }}
                className={`shrink-0 rounded-t-md border-x border-t border-white/20 relative flex flex-col items-center justify-between py-3 px-1.5 transition-all duration-300 cursor-pointer shadow-lg hover:-translate-y-2 ${
                  isPulled ? 'ring-2 ring-[#E5C687] z-10 shadow-2xl' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <span
                  className="w-full h-1 rounded-full opacity-75"
                  style={{ backgroundColor: palette.accent }}
                />
                <span
                  className="font-serif text-[11px] font-semibold tracking-wide line-clamp-1 overflow-hidden max-h-[150px]"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  {book.title}
                </span>
                <span className="font-mono text-[9px] opacity-80 tabular-nums">
                  ₹{book.priceInr || 399}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pulled Volume Spotlight Strip */}
        {pulledBook && (
          <div className="mt-6 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center text-white">
            <div className="md:col-span-2 flex justify-center">
              <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden border border-white/20 shadow-xl bg-[#243E37]">
                <ProtectedImage
                  src={pulledBook.coverUrl}
                  alt={pulledBook.title}
                  fallbackTitle={pulledBook.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="md:col-span-6 space-y-1.5">
              <p className="text-xs text-[#D7C39A]">
                {pulledBook.categoryName} · {pulledBook.authorName}
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold">{pulledBook.title}</h3>
              <p className="text-xs sm:text-sm text-[#D6D3CB] line-clamp-2 leading-relaxed">
                {pulledBook.description}
              </p>
            </div>
            <div className="md:col-span-4 flex flex-wrap md:justify-end gap-2">
              <button
                type="button"
                onClick={() => onInspectInWorkbench(pulledBook)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white text-[#1A1917] hover:bg-[#F8F6F1] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Open in 3D Workbench</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => addToBag(pulledBook)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{isInBag(pulledBook.id) ? 'Add +1' : 'Add to Bag'}</span>
              </button>
              <button
                type="button"
                onClick={() => onBuyCod(pulledBook)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Buy COD · ₹{pulledBook.priceInr || 399}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
