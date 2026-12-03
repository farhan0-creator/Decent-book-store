import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Banknote, Bookmark, Check, ShoppingBag, Sparkles } from 'lucide-react';
import type { Book } from '../types';
import { useAuth } from '../context/AuthContext';
import { useBag } from '../context/BagContext';
import { ProtectedImage } from './ProtectedImage';
import { BookQuickViewModal } from './BookQuickViewModal';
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
  activeBookId,
  onActivate,
  reason,
}) => {
  const navigate = useNavigate();
  const { isSaved, toggleSaveBook } = useAuth();
  const { addToBag, isInBag, openDrawer } = useBag();
  const [localActive, setLocalActive] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35, activeGlow: false });
  const [saving, setSaving] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);

  const saved = isSaved(book.id);
  const isSelected = activeBookId !== undefined ? activeBookId === book.id : localActive;
  const priceInr = book.priceInr || 399;

  const setSelected = (val: boolean) => {
    if (onActivate) {
      onActivate(val ? book.id : null);
    } else {
      setLocalActive(val);
    }
  };

  const updatePointerEffect = (clientX: number, clientY: number, el: HTMLElement) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    const px = (clientX - rect.left) / rect.width - 0.5;
    const py = (clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 8).toFixed(2)),
      ry: Number((px * 10).toFixed(2)),
      mx: Number(xPct.toFixed(1)),
      my: Number(yPct.toFixed(1)),
      activeGlow: true,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    updatePointerEffect(e.clientX, e.clientY, e.currentTarget);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches[0]) {
      updatePointerEffect(e.touches[0].clientX, e.touches[0].clientY, e.currentTarget);
    }
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 35, activeGlow: false });
  };

  const handleCardClick = (e: React.MouseEvent) => {
    const isTouchOrMobile =
      window.matchMedia('(hover: none), (pointer: coarse)').matches || window.innerWidth < 640;
    if (isTouchOrMobile && !isSelected) {
      e.preventDefault();
      setSelected(true);
      return;
    }
    navigate(`/books/${book.slug}`);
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
              <div className="flex items-center justify-between gap-2 text-xs text-[#787268] mb-1.5">
                <div className="flex items-center gap-2 min-w-0 truncate">
                  <span>{book.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{book.authorName}</span>
                </div>
                <span className="font-mono font-semibold text-[#1F4E46] shrink-0">₹{priceInr}</span>
              </div>
              <Link
                to={`/books/${book.slug}`}
                className="font-serif text-xl font-semibold text-[#1A1917] hover:text-[#1F4E46] transition-colors block"
              >
                {book.title}
              </Link>
              <p className="mt-2 text-sm text-[#4A463F] leading-relaxed line-clamp-2">
                {book.description}
              </p>
              {reason && (
                <p className="mt-2 text-xs text-[#1F4E46] font-medium">{reason}</p>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#787268] truncate">
                {book.topics.slice(0, 3).join(' · ')}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickViewOpen(true)}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-[#1A1917] hover:border-[#1F4E46] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1F4E46]" />
                  <span>Quick View</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveClick}
                  aria-label={saved ? `Remove ${book.title} from My Library` : `Save ${book.title} to My Library`}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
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
                  className="min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2DDD3] bg-white text-[#1A1917] hover:border-[#1F4E46] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#1F4E46]" />
                  <span>{isInBag(book.id) ? 'In Bag' : 'Add to Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBuyModalOpen(true)}
                  className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[#1F4E46] text-[#1F4E46] hover:bg-[#1F4E46]/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Buy (COD)</span>
                </button>
                <Link
                  to={`/books/${book.slug}`}
                  className="min-h-[40px] px-4 py-1.5 text-xs font-medium rounded-lg bg-[#1F4E46] text-white hover:bg-[#173B35] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Explore Book</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </article>
        <BookQuickViewModal
          book={book}
          open={quickViewOpen}
          onClose={() => setQuickViewOpen(false)}
          onBuyCod={() => setBuyModalOpen(true)}
        />
        <CodOrderModal book={book} open={buyModalOpen} onClose={() => setBuyModalOpen(false)} />
      </>
    );
  }

  return (
    <>
      <article
        className="group relative flex flex-col book-perspective"
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        onMouseLeave={handleMouseLeave}
      >
        <div
          style={
            {
              transform:
                tilt.rx !== 0 || tilt.ry !== 0
                  ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-7px) scale(1.02)`
                  : isSelected
                  ? 'translateY(-7px) scale(1.02)'
                  : undefined,
              '--mx': `${tilt.mx}%`,
              '--my': `${tilt.my}%`,
            } as React.CSSProperties
          }
          className={`book-cover-3d book-page-edge relative aspect-[3/4] w-full rounded-r-xl rounded-l-[4px] overflow-hidden bg-[#EFECE5] ${
            isSelected
              ? 'shadow-[0_26px_46px_-12px_rgba(31,78,70,0.42)] ring-2 ring-[#B48A3E]/80'
              : 'shadow-[0_10px_24px_-12px_rgba(26,25,23,0.22)] group-hover:shadow-[0_26px_46px_-12px_rgba(31,78,70,0.36)] group-hover:ring-1 group-hover:ring-[#B48A3E]/55'
          }`}
        >
          <button
            type="button"
            aria-expanded={isSelected}
            aria-label={`${book.title} by ${book.authorName}. ${isSelected ? 'Open book details' : 'Preview or open book'}`}
            onClick={handleCardClick}
            className="absolute inset-0 w-full h-full z-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E46] focus-visible:ring-inset"
          >
            <ProtectedImage
              src={book.coverUrl}
              alt={`Cover of ${book.title} by ${book.authorName}`}
              fallbackTitle={book.title}
              className="w-full h-full object-cover pointer-events-none transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>

          {/* Physical spine sheen & dynamic cursor/fingertip spotlight */}
          <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
          <div
            className={`absolute inset-0 book-spotlight pointer-events-none ${
              tilt.activeGlow || isSelected ? 'opacity-100' : 'opacity-0 sm:group-hover:opacity-100'
            }`}
          />

          {/* Top-left quick pop-up view button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setQuickViewOpen(true);
            }}
            aria-label={`Quick view pop-up for ${book.title}`}
            className={`absolute top-2.5 left-2.5 z-20 min-h-[34px] px-2.5 rounded-lg border border-[#E2DDD3]/80 flex items-center gap-1 text-[11px] font-medium transition-all backdrop-blur-md ${
              isSelected
                ? 'bg-white/95 text-[#1A1917] shadow-md opacity-100'
                : 'bg-white/90 text-[#1A1917] opacity-0 sm:group-hover:opacity-100 hover:bg-white shadow-sm'
            }`}
          >
            <Sparkles className="w-3 h-3 text-[#B48A3E]" />
            <span>Quick View</span>
          </button>

          {/* Top-right save quick action */}
          <button
            type="button"
            onClick={handleSaveClick}
            aria-label={saved ? `Remove ${book.title} from My Library` : `Save ${book.title} to My Library`}
            className={`absolute top-2.5 right-2.5 z-20 min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center transition-all backdrop-blur-md ${
              saved
                ? 'bg-[#1F4E46] border-[#1F4E46] text-white shadow-md scale-105'
                : 'bg-white/90 border-[#E2DDD3]/80 text-[#1A1917] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-white shadow-sm'
            }`}
          >
            {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>

          {/* Interactive Reveal Overlay (Desktop Hover & Mobile Tap Activation) */}
          <div
            className={`absolute inset-x-0 bottom-0 z-10 flex flex-col justify-end p-3.5 pt-12 bg-gradient-to-t from-[#141311]/95 via-[#141311]/82 to-transparent text-white transition-all duration-200 ${
              isSelected
                ? 'opacity-100 visible pointer-events-auto'
                : 'opacity-0 invisible pointer-events-none sm:group-hover:opacity-100 sm:group-hover:visible sm:group-hover:pointer-events-auto'
            }`}
          >
            <p className="text-xs text-stone-200 line-clamp-2 leading-relaxed mb-2.5 pointer-events-none">
              {book.description}
            </p>
            <div className="flex items-center gap-1.5">
              <Link
                to={`/books/${book.slug}`}
                className="min-h-[38px] flex-1 px-2.5 py-1.5 rounded-lg bg-[#F8F6F1] text-[#1A1917] hover:bg-white text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>Explore</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setBuyModalOpen(true);
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#1F4E46] hover:bg-[#173B35] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <Banknote className="w-3 h-3" />
                <span>Buy COD</span>
              </button>
              {isSelected && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected(false);
                  }}
                  aria-label={`Close preview for ${book.title}`}
                  className="min-h-[38px] px-2 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium sm:hidden"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Clean unboxed editorial metadata below cover */}
        <div className="mt-3 px-0.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#787268]">
            <span className="truncate">{book.categoryName}</span>
            <span className="font-mono font-semibold text-[#1F4E46] shrink-0">₹{priceInr}</span>
          </div>
          <Link
            to={`/books/${book.slug}`}
            className="mt-1 block font-serif text-base font-semibold text-[#1A1917] hover:text-[#1F4E46] transition-colors leading-snug line-clamp-1"
          >
            {book.title}
          </Link>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <Link
              to={`/authors/${book.authorSlug}`}
              className="block text-xs text-[#4A463F] hover:text-[#1A1917] transition-colors truncate"
            >
              {book.authorName}
            </Link>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (isInBag(book.id) ? openDrawer() : addToBag(book))}
                className="text-[11px] font-medium text-[#4A463F] hover:text-[#1F4E46] hover:underline cursor-pointer"
              >
                {isInBag(book.id) ? 'In Bag' : '+ Bag'}
              </button>
              <span aria-hidden="true" className="text-[#CFC8BA] text-[10px]">·</span>
              <button
                type="button"
                onClick={() => setBuyModalOpen(true)}
                className="text-[11px] font-semibold text-[#1F4E46] hover:underline cursor-pointer"
              >
                Buy COD
              </button>
            </div>
          </div>
          {reason && (
            <p className="mt-1.5 text-xs text-[#1F4E46] font-medium line-clamp-2">{reason}</p>
          )}
        </div>
      </article>

      <BookQuickViewModal
        book={book}
        open={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
        onBuyCod={() => setBuyModalOpen(true)}
      />
      <CodOrderModal book={book} open={buyModalOpen} onClose={() => setBuyModalOpen(false)} />
    </>
  );
};
