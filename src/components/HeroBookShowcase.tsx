import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Banknote,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ShoppingBag,
} from 'lucide-react';
import type { Book } from '../types';
import { useBag } from '../context/BagContext';
import { useBookTransition } from '../context/BookTransitionContext';
import { getSpinePalette } from '../utils/studioLogic';
import { ProtectedImage } from './ProtectedImage';
import { CodOrderModal } from './CodOrderModal';

interface HeroBookShowcaseProps {
  books: Book[];
  backdropUrl?: string;
}

export const HeroBookShowcase: React.FC<HeroBookShowcaseProps> = ({ books, backdropUrl }) => {
  const { addToBag, isInBag, openDrawer } = useBag();
  const { openBookWithTransition } = useBookTransition();
  const shelfBooks = books.slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [tilt, setTilt] = useState({ rx: 3, ry: 18, mx: 50, my: 35 });
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [orderBook, setOrderBook] = useState<Book | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeIndex >= shelfBooks.length && shelfBooks.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, shelfBooks.length]);

  useEffect(() => {
    if (!autoCycle || isPointerInside || shelfBooks.length <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % shelfBooks.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoCycle, isPointerInside, shelfBooks.length]);

  const activeBook = shelfBooks[activeIndex];

  const handleNext = useCallback(() => {
    if (shelfBooks.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % shelfBooks.length);
  }, [shelfBooks.length]);

  const handlePrev = useCallback(() => {
    if (shelfBooks.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + shelfBooks.length) % shelfBooks.length);
  }, [shelfBooks.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const nx = (xPct - 50) / 50;
    const ny = (yPct - 50) / 50;
    setTilt({
      rx: -ny * 9,
      ry: nx * 16 + 12,
      mx: Math.max(0, Math.min(100, xPct)),
      my: Math.max(0, Math.min(100, yPct)),
    });
  };

  if (!activeBook) {
    return (
      <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD3] bg-[#EFECE5] shadow-sm min-h-[340px]">
        <ProtectedImage
          src={backdropUrl}
          alt="Curated reading room at Decent Book Store"
          eager
          className="w-full h-full object-cover min-h-[340px]"
        />
      </div>
    );
  }

  const spinePalette = getSpinePalette(activeBook);
  const priceInr = activeBook.priceInr || 399;

  return (
    <>
      <div
        className="relative rounded-2xl overflow-hidden border border-[#3B2B1B] editorial-dark-stage shadow-2xl p-5 sm:p-7 flex flex-col justify-between min-h-[440px] lg:min-h-[485px]"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            handleNext();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            handlePrev();
          }
        }}
      >
        {backdropUrl && (
          <div className="absolute inset-0 pointer-events-none opacity-20 mix-blend-luminosity">
            <ProtectedImage
              src={backdropUrl}
              alt=""
              eager
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1A16]/95 via-[#122620]/65 to-[#162E28]/55 pointer-events-none" />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-52 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 65% 75% at 30% 0%, rgba(229, 198, 135, 0.22) 0%, transparent 72%)',
          }}
        />

        {/* Top Bar inside Showcase */}
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#D7C39A] font-medium">
            Featured Edition · {String(activeIndex + 1).padStart(2, '0')} / {String(shelfBooks.length).padStart(2, '0')}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoCycle((prev) => !prev)}
              aria-label={autoCycle ? 'Pause spotlight rotation' : 'Resume spotlight rotation'}
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              {autoCycle ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous featured volume"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next featured volume"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Solid 3D Book Volume + Title & Price Spotlight */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-5 sm:gap-6 items-center my-auto py-5">
          <div
            ref={stageRef}
            onMouseEnter={() => setIsPointerInside(true)}
            onMouseLeave={() => {
              setIsPointerInside(false);
              setTilt({ rx: 3, ry: 18, mx: 50, my: 35 });
            }}
            onMouseMove={handleMouseMove}
            className="sm:col-span-5 flex flex-col items-center justify-center book-stage-3d"
          >
            <div
              key={activeBook.id}
              className="w-[175px] sm:w-[198px] aspect-[3/4] relative shelf-book-enter"
            >
              <button
                type="button"
                onClick={() => openBookWithTransition(activeBook)}
                aria-label={`Open ${activeBook.title} edition`}
                className="book-flip-inner w-full h-full cursor-pointer block text-left focus-visible:outline-none"
                style={{
                  transform: isPointerInside
                    ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-6px) scale(1.03)`
                    : 'rotateY(18deg) rotateX(3deg)',
                }}
              >
                <div className="book-inner-board-back" style={{ backgroundColor: spinePalette.bg }} />
                <div className="book-core-slice" style={{ transform: 'translateZ(-12px)' }} />
                <div className="book-core-3d" />
                <div className="book-core-slice" style={{ transform: 'translateZ(12px)' }} />
                <div className="book-inner-board-front" style={{ backgroundColor: spinePalette.bg }} />

                {/* Front Cover */}
                <div
                  className="book-face-front absolute inset-0 rounded-r-[4px] rounded-l-none overflow-hidden bg-[#EFECE5] border border-white/25 shadow-[0_26px_44px_-12px_rgba(0,0,0,0.7)]"
                  style={{
                    ['--mx' as string]: `${tilt.mx}%`,
                    ['--my' as string]: `${tilt.my}%`,
                  }}
                >
                  <ProtectedImage
                    src={activeBook.coverUrl}
                    alt={`${activeBook.title} cover`}
                    fallbackTitle={activeBook.title}
                    eager
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 pointer-events-none book-spine-sheen" />
                  <div
                    className={`absolute inset-0 pointer-events-none book-spotlight ${
                      isPointerInside ? 'opacity-100' : 'opacity-30'
                    }`}
                  />
                </div>

                {/* Solid Back Cover */}
                <div
                  className="book-face-back absolute inset-0 rounded-l-[4px] rounded-r-none border border-white/15"
                  style={{ backgroundColor: spinePalette.bg }}
                />

                {/* Physical Left Spine */}
                <div
                  className="book-spine-3d border-y border-white/20 flex items-center justify-center overflow-hidden shadow-inner"
                  style={{ backgroundColor: spinePalette.bg, color: spinePalette.text }}
                >
                  <span
                    className="text-[10px] font-serif tracking-wider whitespace-nowrap px-3 opacity-95"
                    style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  >
                    {activeBook.title}
                  </span>
                </div>

                {/* Ribbed Page Edges */}
                <div className="book-edge-right-3d" style={{ borderColor: spinePalette.bg }} />
                <div className="book-edge-top-3d" style={{ borderColor: spinePalette.bg }} />
                <div className="book-edge-bottom-3d" style={{ borderColor: spinePalette.bg }} />
              </button>
            </div>
            <div
              aria-hidden="true"
              className="mt-4 w-36 h-3 rounded-full bg-black/55 blur-md pointer-events-none"
            />
          </div>

          {/* Book Name, Price & Direct Actions */}
          <div className="sm:col-span-7 flex flex-col justify-center text-left min-w-0">
            <div key={`copy-${activeBook.id}`} className="shelf-panel-enter">
              <p className="text-[11px] uppercase tracking-widest text-[#D7C39A] font-medium truncate">
                {activeBook.categoryName} · {activeBook.authorName}
              </p>
              <h2 className="mt-2 font-serif text-2xl sm:text-[1.9rem] font-semibold text-white leading-tight line-clamp-2">
                {activeBook.title}
              </h2>
              <p className="mt-2.5 text-sm text-[#D6D3CB] leading-relaxed line-clamp-2">
                {activeBook.description}
              </p>

              {/* Prominent Editorial Price Block */}
              <div className="mt-4 inline-flex items-baseline gap-3 px-4 py-2.5 rounded-xl bg-white/10 border border-[#E5C687]/35">
                <span className="font-mono text-2xl sm:text-[1.7rem] font-bold text-[#F4E6C3] tabular-nums">
                  ₹{priceInr}
                </span>
                <span className="text-xs text-[#D7C39A] font-medium">
                  Cash on Delivery Available
                </span>
              </div>

              <div className="mt-5 flex flex-wrap sm:flex-nowrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openBookWithTransition(activeBook)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F8F6F1] text-[#142621] hover:bg-white transition-colors text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#1F4E46]" />
                  <span>View Book</span>
                </button>
                <button
                  type="button"
                  onClick={() => (isInBag(activeBook.id) ? openDrawer() : addToBag(activeBook))}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 text-white hover:bg-white/20 transition-colors text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isInBag(activeBook.id) ? 'In Bag' : 'Add to Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderBook(activeBook)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] transition-colors text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Buy COD · ₹{priceInr}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Brass-Trimmed Book Selector Rail (Image, Name, Price) */}
        <div className="relative z-10 border-t border-white/10 pt-3.5">
          <div className="grid grid-cols-5 gap-2">
            {shelfBooks.map((book, idx) => {
              const isSelected = idx === activeIndex;
              const thumbPalette = getSpinePalette(book);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Preview ${book.title}`}
                  aria-pressed={isSelected}
                  className={`group text-left rounded-lg p-1.5 transition-all border relative cursor-pointer ${
                    isSelected
                      ? 'bg-white/15 border-[#D7C39A]/80 -translate-y-0.5 shadow-lg'
                      : 'bg-white/5 border-transparent hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-10 rounded-[3px] overflow-hidden shrink-0 border border-white/15 relative"
                      style={{ backgroundColor: thumbPalette.bg }}
                    >
                      <ProtectedImage
                        src={book.coverUrl}
                        alt={book.title}
                        fallbackTitle={book.title}
                        eager
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="hidden md:block min-w-0">
                      <p className="text-[11px] font-medium text-white truncate leading-tight">
                        {book.title}
                      </p>
                      <p className="text-[11px] text-[#F4E6C3] font-mono font-semibold tabular-nums mt-0.5">
                        ₹{book.priceInr || 399}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <CodOrderModal book={orderBook} open={Boolean(orderBook)} onClose={() => setOrderBook(null)} />
    </>
  );
};
