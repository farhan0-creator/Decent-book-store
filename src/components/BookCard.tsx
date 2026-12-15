import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, Bookmark, Check, ShoppingBag } from 'lucide-react';
import type { Book } from '../types';
import { useAuth } from '../context/AuthContext';
import { useBag } from '../context/BagContext';
import { ProtectedImage } from './ProtectedImage';
import { CodOrderModal } from './CodOrderModal';

interface BookCardProps {
  book: Book;
  variant?: 'grid' | 'list';
  activeBookId?: number | null;
  onActivate?: (bookId: number | null) => void;
  reason?: string;
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  variant = 'grid',
  reason,
}) => {
  const { isSaved, toggleSaveBook } = useAuth();
  const { addToBag, isInBag, openDrawer } = useBag();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35, activeGlow: false });
  const [saving, setSaving] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);

  const saved = isSaved(book.id);
  const priceInr = book.priceInr || 399;
  const inStock = book.isInStock !== false && (book.stockCount === undefined || book.stockCount > 0);

  const updatePointerEffect = (clientX: number, clientY: number, el: HTMLElement) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    const px = (clientX - rect.left) / rect.width - 0.5;
    const py = (clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 7).toFixed(2)),
      ry: Number((px * 9).toFixed(2)),
      mx: Number(xPct.toFixed(1)),
      my: Number(yPct.toFixed(1)),
      activeGlow: true,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    updatePointerEffect(e.clientX, e.clientY, e.currentTarget);
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 35, activeGlow: false });
  };

  const handleSaveClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await toggleSaveBook(book);
    } finally {
      setSaving(false);
    }
  };

  if (variant === 'list') {
    return (
      <>
        <article className="group flex flex-col sm:flex-row gap-5 p-4 sm:p-5 bg-white border border-[#E2DDD3] rounded-xl transition-all hover:shadow-md hover:border-[#CFC8BA]">
          <Link
            to={`/books/${book.slug}`}
            className="w-28 sm:w-32 shrink-0 aspect-[3/4] rounded-lg overflow-hidden relative shadow-sm bg-[#EFECE5] book-page-edge"
          >
            <ProtectedImage
              src={book.coverUrl}
              alt={`Cover of ${book.title} by ${book.authorName}`}
              fallbackTitle={book.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
          </Link>
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#787268] truncate">
                    {book.categoryName} · {book.authorName}
                  </p>
                  <Link
                    to={`/books/${book.slug}`}
                    className="mt-1 font-serif text-xl font-semibold text-[#1A1917] hover:text-[#1F4E46] transition-colors block"
                  >
                    {book.title}
                  </Link>
                </div>
                <span className="font-mono text-xl font-bold text-[#1F4E46] tabular-nums shrink-0">
                  ₹{priceInr}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#4A463F] leading-relaxed line-clamp-2">
                {book.description}
              </p>
              {reason && (
                <p className="mt-2 text-xs text-[#1F4E46] font-medium">{reason}</p>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#787268]">Cash on Delivery Available</span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSaveClick}
                  aria-label={saved ? `Remove ${book.title} from My Library` : `Save ${book.title} to My Library`}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    saved
                      ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46]'
                      : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917]'
                  }`}
                >
                  {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => (isInBag(book.id) ? openDrawer() : addToBag(book))}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-[#1A1917] hover:border-[#1F4E46] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#1F4E46]" />
                  <span>{isInBag(book.id) ? 'In Bag' : 'Add to Bag'}</span>
                </button>
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => setBuyModalOpen(true)}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1F4E46] text-white hover:bg-[#173B35] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>{inStock ? 'Buy COD' : 'Out of Stock'}</span>
                </button>
                <Link
                  to={`/books/${book.slug}`}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#CFC8BA] text-[#1A1917] hover:border-[#1A1917] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </article>
        <CodOrderModal book={book} open={buyModalOpen} onClose={() => setBuyModalOpen(false)} />
      </>
    );
  }

  return (
    <>
      <article
        className="group relative flex flex-col book-perspective h-full"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Clean, Unobstructed Book Cover Image */}
        <div
          style={
            {
              transform:
                tilt.rx !== 0 || tilt.ry !== 0
                  ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px) scale(1.015)`
                  : undefined,
              '--mx': `${tilt.mx}%`,
              '--my': `${tilt.my}%`,
            } as React.CSSProperties
          }
          className="book-cover-3d book-page-edge relative aspect-[3/4] w-full rounded-r-xl rounded-l-[4px] overflow-hidden bg-[#EFECE5] shadow-[0_12px_26px_-12px_rgba(26,25,23,0.22)] group-hover:shadow-[0_24px_42px_-12px_rgba(31,78,70,0.34)] group-hover:ring-1 group-hover:ring-[#B48A3E]/60"
        >
          <Link
            to={`/books/${book.slug}`}
            aria-label={`View ${book.title} by ${book.authorName} — ₹${priceInr}`}
            className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E46] focus-visible:ring-inset"
          >
            <ProtectedImage
              src={book.coverUrl}
              alt={`Cover of ${book.title} by ${book.authorName}`}
              fallbackTitle={book.title}
              className="w-full h-full object-cover pointer-events-none transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </Link>

          <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
          <div
            className={`absolute inset-0 book-spotlight pointer-events-none ${
              tilt.activeGlow ? 'opacity-100' : 'opacity-0 sm:group-hover:opacity-100'
            }`}
          />

          {/* Quiet Top-Right Save Bookmark */}
          <button
            type="button"
            onClick={handleSaveClick}
            aria-label={saved ? `Remove ${book.title} from My Library` : `Save ${book.title} to My Library`}
            className={`absolute top-2.5 right-2.5 z-20 min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center transition-opacity duration-150 cursor-pointer ${
              saved
                ? 'bg-[#1F4E46] border-[#1F4E46] text-white shadow-md opacity-100'
                : 'bg-white/95 border-[#E2DDD3]/90 text-[#1A1917] opacity-0 sm:group-hover:opacity-100 hover:bg-white shadow-sm'
            }`}
          >
            {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Highlighted Book Name & Theme-Matched Price Bar */}
        <div className="mt-3.5 flex-1 flex flex-col justify-between px-0.5">
          <div>
            <p className="text-[11px] text-[#787268] truncate">
              {book.categoryName} · {book.authorName}
            </p>
            <Link
              to={`/books/${book.slug}`}
              className="mt-1 block font-serif text-[16px] sm:text-[17px] font-semibold text-[#1A1917] hover:text-[#1F4E46] transition-colors leading-snug line-clamp-2"
            >
              {book.title}
            </Link>
            {reason && (
              <p className="mt-1 text-xs text-[#1F4E46] font-medium line-clamp-2">{reason}</p>
            )}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E2DDD3] flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-mono text-base sm:text-lg font-bold text-[#1F4E46] tabular-nums">
                ₹{priceInr}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#8B6A2B] font-semibold">
                COD
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!inStock}
                onClick={() => (isInBag(book.id) ? openDrawer() : addToBag(book))}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#CFC8BA] bg-[#F8F6F1] text-[11px] font-semibold text-[#1A1917] hover:border-[#1F4E46] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isInBag(book.id) ? 'In Bag' : '+ Bag'}
              </button>
              <button
                type="button"
                disabled={!inStock}
                onClick={() => setBuyModalOpen(true)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1F4E46] hover:bg-[#173B35] disabled:opacity-50 text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {inStock ? 'Buy' : 'Sold Out'}
              </button>
            </div>
          </div>
        </div>
      </article>

      <CodOrderModal book={book} open={buyModalOpen} onClose={() => setBuyModalOpen(false)} />
    </>
  );
};
