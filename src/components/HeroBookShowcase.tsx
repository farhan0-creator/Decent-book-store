import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, ChevronLeft, ChevronRight, Eye, Pause, Play, ShoppingBag } from 'lucide-react';
import type { Book } from '../types';
import { useBag } from '../context/BagContext';
import { ProtectedImage } from './ProtectedImage';
import { BookQuickViewModal } from './BookQuickViewModal';
import { CodOrderModal } from './CodOrderModal';

interface HeroBookShowcaseProps {
  books: Book[];
  backdropUrl?: string;
}

export const HeroBookShowcase: React.FC<HeroBookShowcaseProps> = ({ books, backdropUrl }) => {
  const { addToBag, isInBag, openDrawer } = useBag();
  const shelfBooks = books.slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 35 });
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [quickViewBook, setQuickViewBook] = useState<Book | null>(null);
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
      rx: -ny * 7,
      ry: nx * 9,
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

  return (
    <>
      <div
        className="relative rounded-2xl overflow-hidden border border-[#DDD6C8] editorial-dark-stage shadow-xl p-5 sm:p-7 flex flex-col justify-between min-h-[430px] lg:min-h-[470px]"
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
        {/* Subtle library room backdrop texture */}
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

        {/* Top Bar inside Showcase */}
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#D7C39A] font-medium">
            Spotlight Shelf · Volume {String(activeIndex + 1).padStart(2, '0')} / {String(shelfBooks.length).padStart(2, '0')}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoCycle((prev) => !prev)}
              aria-label={autoCycle ? 'Pause spotlight rotation' : 'Resume spotlight rotation'}
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center"
            >
              {autoCycle ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous featured volume"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next featured volume"
              className="w-8 h-8 rounded-lg border border-white/15 bg-white/5 text-[#F8F6F1] hover:bg-white/15 transition-colors inline-flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Interactive 3D Pedestal + Active Book Details */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-5 sm:gap-6 items-center my-auto py-5">
          {/* 3D Tilting Book Cover */}
          <div
            ref={stageRef}
            onMouseEnter={() => setIsPointerInside(true)}
            onMouseLeave={() => {
              setIsPointerInside(false);
              setTilt({ rx: 0, ry: 0, mx: 50, my: 35 });
            }}
            onMouseMove={handleMouseMove}
            className="sm:col-span-5 flex justify-center book-perspective"
          >
            <div
              key={activeBook.id}
              className="w-[175px] sm:w-[196px] aspect-[3/4] relative shelf-book-enter"
            >
              <div
                className="w-full h-full rounded-r-lg rounded-l-[3px] overflow-hidden book-cover-3d book-page-edge-deep relative border border-white/15"
                style={{
                  transform: isPointerInside
                    ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-6px) scale(1.03)`
                    : 'rotateY(-8deg) rotateX(2deg)',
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
                    isPointerInside ? 'opacity-100' : 'opacity-25'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Active Book Editorial Copy & Actions */}
          <div className="sm:col-span-7 flex flex-col justify-center text-left min-w-0">
            <div key={`copy-${activeBook.id}`} className="shelf-panel-enter">
              <p className="text-[11px] uppercase tracking-widest text-[#D7C39A] font-medium">
                {activeBook.categoryName} · {activeBook.authorName}
              </p>
              <h2 className="mt-2 font-serif text-2xl sm:text-[1.75rem] font-semibold text-white leading-tight line-clamp-2">
                {activeBook.title}
              </h2>
              <p className="mt-2.5 text-sm text-[#D6D3CB] leading-relaxed line-clamp-3">
                {activeBook.description}
              </p>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-lg font-semibold text-[#F4E6C3] tabular-nums">
                  ₹{activeBook.priceInr || 399}
                </span>
                <span className="text-xs text-[#A9B5B0]">Cash on Delivery Available</span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-1.5">
                <Link
                  to={`/books/${activeBook.slug}`}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F8F6F1] text-[#142621] hover:bg-white transition-colors text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Explore Book</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setQuickViewBook(activeBook)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Quick Look</span>
                </button>
                <button
                  type="button"
                  onClick={() => (isInBag(activeBook.id) ? openDrawer() : addToBag(activeBook))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isInBag(activeBook.id) ? 'View Bag' : 'Add Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderBook(activeBook)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] transition-colors text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Buy COD</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Interactive Spine Selector Strip */}
        <div className="relative z-10 border-t border-white/10 pt-3.5">
          <div className="grid grid-cols-5 gap-2">
            {shelfBooks.map((book, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Preview ${book.title}`}
                  aria-pressed={isSelected}
                  className={`group text-left rounded-lg p-1.5 transition-all border ${
                    isSelected
                      ? 'bg-white/15 border-[#D7C39A]/70 -translate-y-0.5'
                      : 'bg-white/5 border-transparent hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-9 rounded-[3px] overflow-hidden shrink-0 bg-[#243E37] border border-white/10">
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
                      <p className="text-[10px] text-[#B8C4BF] truncate">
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

      <BookQuickViewModal
        book={quickViewBook}
        open={Boolean(quickViewBook)}
        onClose={() => setQuickViewBook(null)}
        onBuyCod={(b) => {
          setQuickViewBook(null);
          setOrderBook(b);
        }}
      />
      <CodOrderModal book={orderBook} open={Boolean(orderBook)} onClose={() => setOrderBook(null)} />
    </>
  );
};
