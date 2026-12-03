import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, Bookmark, Check, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { Book } from '../types';
import { useAuth } from '../context/AuthContext';
import { useBag } from '../context/BagContext';
import { ProtectedImage } from './ProtectedImage';

interface BookQuickViewModalProps {
  book: Book | null;
  open: boolean;
  onClose: () => void;
  onBuyCod: (book: Book) => void;
}

export const BookQuickViewModal: React.FC<BookQuickViewModalProps> = ({
  book,
  open,
  onClose,
  onBuyCod,
}) => {
  const { isSaved, toggleSaveBook } = useAuth();
  const { addToBag, isInBag, openDrawer } = useBag();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35 });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !book) return null;

  const saved = isSaved(book.id);

  const handlePointerMove = (clientX: number, clientY: number, el: HTMLElement) => {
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
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view for ${book.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1917]/55 backdrop-blur-sm modal-backdrop-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#F8F6F1] border border-[#E2DDD3] rounded-2xl shadow-2xl overflow-hidden modal-pop-in my-auto"
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-white border-b border-[#E2DDD3]">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-[#1F4E46]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Book Preview</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#787268] hover:text-[#1A1917] hover:bg-[#EFECE5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
          <div className="sm:col-span-5 book-perspective">
            <div
              onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY, e.currentTarget)}
              onTouchMove={(e) => {
                if (e.touches[0]) handlePointerMove(e.touches[0].clientX, e.touches[0].clientY, e.currentTarget);
              }}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0, mx: 50, my: 35 })}
              style={
                {
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-4px)`,
                  '--mx': `${tilt.mx}%`,
                  '--my': `${tilt.my}%`,
                } as React.CSSProperties
              }
              className="book-cover-3d book-page-edge relative aspect-[3/4] max-w-[230px] mx-auto rounded-xl overflow-hidden shadow-[0_24px_46px_-14px_rgba(26,25,23,0.38)] bg-[#EFECE5]"
            >
              <ProtectedImage
                src={book.coverUrl}
                alt={`Cover of ${book.title}`}
                fallbackTitle={book.title}
                eager
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
              <div className="absolute inset-0 book-spotlight pointer-events-none" />
            </div>
          </div>

          <div className="sm:col-span-7 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#787268]">
                <span className="font-medium text-[#1F4E46]">{book.categoryName}</span>
                <span className="font-mono font-semibold text-[#1A1917]">₹{book.priceInr || 399} · COD</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] leading-tight mt-1">
                {book.title}
              </h2>
              <p className="text-sm text-[#4A463F] mt-1">
                By <span className="font-semibold text-[#1A1917]">{book.authorName}</span>
              </p>
            </div>

            <p className="text-sm text-[#4A463F] leading-relaxed line-clamp-4">
              {book.overview || book.description}
            </p>

            {book.topics.length > 0 && (
              <p className="text-xs text-[#787268]">
                Topics: <span className="text-[#1A1917] font-medium">{book.topics.slice(0, 4).join(' · ')}</span>
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBuyCod(book);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Banknote className="w-4 h-4" />
                <span>Buy Now (COD · ₹{book.priceInr || 399})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isInBag(book.id)) {
                    onClose();
                    openDrawer();
                  } else {
                    addToBag(book);
                  }
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] hover:border-[#1F4E46] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#1F4E46]" />
                <span>{isInBag(book.id) ? 'In Bag' : 'Add to Bag'}</span>
              </button>

              <Link
                to={`/books/${book.slug}`}
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] hover:border-[#1A1917] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Explore Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => toggleSaveBook(book)}
                aria-label={saved ? 'Remove from library' : 'Save to library'}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  saved
                    ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46]'
                    : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917]'
                }`}
              >
                {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
