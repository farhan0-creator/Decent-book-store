import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Book } from '../types';
import { getSpinePalette } from '../utils/studioLogic';
import { ProtectedImage } from '../components/ProtectedImage';

interface BookTransitionContextValue {
  openBookWithTransition: (book: Book, targetPath?: string) => void;
  isTransitioning: boolean;
}

const BookTransitionContext = createContext<BookTransitionContextValue | undefined>(undefined);

export const BookTransitionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [phase, setPhase] = useState<'idle' | 'opening' | 'fading'>('idle');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const openBookWithTransition = useCallback(
    (book: Book, targetPath?: string) => {
      const dest = targetPath || `/books/${book.slug}?opened=1#buying-section`;

      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        navigate(dest);
        return;
      }

      clearTimers();
      setActiveBook(book);
      setPhase('opening');

      // Navigate right after the hardcover and pages fan wide open into a two-page spread
      const navTimer = window.setTimeout(() => {
        navigate(dest);
        setPhase('fading');
      }, 980);

      const cleanupTimer = window.setTimeout(() => {
        setActiveBook(null);
        setPhase('idle');
      }, 1340);

      timersRef.current = [navTimer, cleanupTimer];
    },
    [navigate]
  );

  const palette = activeBook ? getSpinePalette(activeBook) : null;

  return (
    <BookTransitionContext.Provider
      value={{
        openBookWithTransition,
        isTransitioning: activeBook !== null,
      }}
    >
      {children}

      {activeBook && palette && (
        <div
          aria-hidden="true"
          data-testid="book-opening-transition"
          className={`fixed inset-0 z-[100] flex items-center justify-center pointer-events-auto transition-opacity duration-300 ${
            phase === 'fading' ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            background:
              'radial-gradient(circle at 52% 48%, rgba(31, 78, 70, 0.94) 0%, rgba(15, 29, 25, 0.97) 58%, rgba(9, 16, 14, 0.99) 100%)',
          }}
        >
          {/* Ambient Golden Dust Halo */}
          <div
            className="absolute w-[420px] h-[420px] rounded-full pointer-events-none blur-3xl opacity-35"
            style={{ backgroundColor: palette.accent }}
          />

          <div className="book-opening-scene relative flex flex-col items-center">
            {/* True 3D Hardcover Book Assembly */}
            <div className="book-opening-assembly relative w-[240px] sm:w-[290px] aspect-[3/4]">
              {/* Back Cover Base + Right Buying Preview Interior Page */}
              <div
                className="absolute inset-0 rounded-r-xl rounded-l-[4px] border border-[#C9C1B0] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.75)] overflow-hidden"
                style={{ backgroundColor: palette.bg }}
              >
                {/* Thick Cream Right Page Stack */}
                <div className="absolute inset-[6px] left-[10px] rounded-r-lg bg-[#FAF7F0] shadow-inner flex flex-col justify-between p-5 sm:p-6 text-[#1A1917] border-l border-[#D7CFC0]">
                  {/* Gutter Shadow */}
                  <div
                    className="absolute inset-y-0 left-0 w-7 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(26,25,23,0.16) 0%, rgba(26,25,23,0.04) 55%, transparent 100%)',
                    }}
                  />
                  <div className="relative z-10 space-y-2.5 pl-1">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#1F4E46] font-semibold">
                      Opening Edition
                    </p>
                    <h2 className="font-serif text-lg sm:text-xl font-semibold leading-snug line-clamp-3">
                      {activeBook.title}
                    </h2>
                    <p className="text-xs text-[#6A655D]">By {activeBook.authorName}</p>
                    <div className="pt-2 space-y-1.5 opacity-60">
                      <div className="h-1.5 w-full rounded bg-[#D7CFC0]" />
                      <div className="h-1.5 w-11/12 rounded bg-[#D7CFC0]" />
                      <div className="h-1.5 w-4/5 rounded bg-[#D7CFC0]" />
                    </div>
                  </div>

                  <div className="relative z-10 pt-3 border-t border-[#E2DDD3] flex items-center justify-between pl-1">
                    <span className="text-[11px] font-medium text-[#6A655D]">Cash on Delivery</span>
                    <span className="font-mono text-sm font-bold text-[#1F4E46] tabular-nums">
                      ₹{activeBook.priceInr || 399}
                    </span>
                  </div>
                </div>
              </div>

              {/* Left Hardcover Spine Hinge Shadow */}
              <div
                className="absolute inset-y-0 left-0 w-4 rounded-l-[4px] pointer-events-none z-20"
                style={{
                  background: `linear-gradient(90deg, rgba(0,0,0,0.42), ${palette.bg}, rgba(255,255,255,0.16))`,
                }}
              />

              {/* Ribbon Bookmark Peeking from Bottom */}
              <div
                className="absolute -bottom-5 right-9 w-3 h-8 rounded-b-sm shadow-md z-0"
                style={{ backgroundColor: '#B48A3E' }}
              />

              {/* Staggered Fanning Cream Pages (Leaves 3, 2, 1) */}
              <div className="book-open-page-leaf-3 absolute inset-[6px] left-[8px] rounded-r-lg bg-[#F4EFE4] border border-[#DDD4C2] shadow-md z-10">
                <div className="p-5 space-y-2 opacity-40">
                  <div className="h-2 w-1/2 rounded bg-[#C7BFA9]" />
                  <div className="h-1.5 w-full rounded bg-[#D8D0BE]" />
                  <div className="h-1.5 w-5/6 rounded bg-[#D8D0BE]" />
                </div>
              </div>

              <div className="book-open-page-leaf-2 absolute inset-[6px] left-[8px] rounded-r-lg bg-[#F7F3EA] border border-[#DDD4C2] shadow-md z-20">
                <div className="p-5 space-y-2 opacity-45">
                  <div className="h-2 w-2/3 rounded bg-[#C7BFA9]" />
                  <div className="h-1.5 w-full rounded bg-[#D8D0BE]" />
                  <div className="h-1.5 w-4/5 rounded bg-[#D8D0BE]" />
                </div>
              </div>

              <div className="book-open-page-leaf-1 absolute inset-[6px] left-[8px] rounded-r-lg bg-[#FAF7F0] border border-[#DDD4C2] shadow-lg z-30">
                <div className="h-full flex flex-col justify-between p-6 text-center items-center">
                  <span className="text-[9px] uppercase tracking-[0.22em] text-[#787268]">
                    Decent Book Store
                  </span>
                  <div className="space-y-1.5">
                    <div className="w-10 h-px bg-[#B48A3E] mx-auto" />
                    <p className="font-serif text-sm font-semibold text-[#1A1917] line-clamp-2">
                      {activeBook.title}
                    </p>
                    <div className="w-10 h-px bg-[#B48A3E] mx-auto" />
                  </div>
                  <span className="text-[10px] text-[#787268]">{activeBook.categoryName}</span>
                </div>
              </div>

              {/* Front Hardcover Leaf (Swings open around left spine hinge to -170deg) */}
              <div className="book-open-cover-leaf absolute inset-0 z-40">
                {/* Outside Front Cover */}
                <div
                  className="absolute inset-0 rounded-r-xl rounded-l-[4px] overflow-hidden border border-white/25 shadow-2xl"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'translateZ(2px)',
                  }}
                >
                  <ProtectedImage
                    src={activeBook.coverUrl}
                    alt={`${activeBook.title} cover`}
                    fallbackTitle={activeBook.title}
                    eager
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
                </div>

                {/* Inside Left Endpaper (Visible once cover swings past -90deg) */}
                <div
                  className="absolute inset-0 rounded-l-xl rounded-r-[4px] bg-[#EFE9DA] border border-[#D4CBB6] p-6 flex flex-col justify-between shadow-2xl"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(2px)',
                  }}
                >
                  <div className="border border-[#B48A3E]/40 rounded-lg h-full p-4 flex flex-col justify-between bg-[#FAF7F0]/75">
                    <span className="text-[9px] uppercase tracking-[0.2em] text-[#7A6A4E]">
                      Ex Libris · Curated Edition
                    </span>
                    <div className="space-y-1.5">
                      <p className="font-serif text-base font-semibold text-[#1A1917] line-clamp-2">
                        {activeBook.title}
                      </p>
                      <p className="text-xs text-[#5C5549]">{activeBook.authorName}</p>
                    </div>
                    <span className="text-[10px] font-mono text-[#1F4E46]">
                      Ready for COD Checkout
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-8 text-xs tracking-[0.2em] uppercase text-[#E5C687] font-medium">
              Opening Edition in Buying Section…
            </p>
          </div>
        </div>
      )}
    </BookTransitionContext.Provider>
  );
};

export function useBookTransition() {
  const ctx = useContext(BookTransitionContext);
  if (!ctx) {
    throw new Error('useBookTransition must be used within BookTransitionProvider');
  }
  return ctx;
}
