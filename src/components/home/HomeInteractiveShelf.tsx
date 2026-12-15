import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, BookOpen, Grid2x2, Layers, ShoppingBag } from 'lucide-react';
import type { Book } from '../../types';
import { getBookSpineSpec, getSpinePalette } from '../../utils/studioLogic';
import { useBag } from '../../context/BagContext';
import { useBookTransition } from '../../context/BookTransitionContext';
import { BookCard } from '../BookCard';
import { ProtectedImage } from '../ProtectedImage';

export const HOME_SHELF_TRACKS = [
  { slug: 'ssc-books', label: '10th TG SSC' },
  { slug: 'cbse-books', label: 'CBSE Books' },
  { slug: 'ncert-books', label: 'NCERT Books' },
  { slug: 'neet-books', label: 'NEET Prep' },
  { slug: 'telangana-education-books', label: 'Telangana Editions' },
  { slug: 'indian-novels', label: 'Indian Novels' },
  { slug: 'indian-magazines', label: 'Indian Magazines' },
] as const;

interface HomeInteractiveShelfProps {
  books: Book[];
  activeBookId: number | null;
  onActivateBook: (bookId: number | null) => void;
}

export const HomeInteractiveShelf: React.FC<HomeInteractiveShelfProps> = ({
  books,
  activeBookId,
  onActivateBook,
}) => {
  const { addToBag, isInBag } = useBag();
  const { openBookWithTransition } = useBookTransition();
  const [activeShelfSlug, setActiveShelfSlug] = useState<string>('ssc-books');
  const [viewMode, setViewMode] = useState<'ledge' | 'spines'>('ledge');
  const [pulledSpineId, setPulledSpineId] = useState<number | null>(null);
  const [hoveredSpineId, setHoveredSpineId] = useState<number | null>(null);

  const trackBooks = useMemo(
    () => books.filter((b) => b.categorySlug === activeShelfSlug),
    [books, activeShelfSlug]
  );

  const ledgeBooks = useMemo(() => trackBooks.slice(0, 4), [trackBooks]);
  const spineBooks = useMemo(() => {
    const base = trackBooks.length > 0 ? trackBooks : books;
    return base.slice(0, 12);
  }, [trackBooks, books]);

  const activeSpineBook =
    spineBooks.find((b) => b.id === pulledSpineId) || spineBooks[0] || null;
  const activeTrackLabel =
    HOME_SHELF_TRACKS.find((t) => t.slug === activeShelfSlug)?.label || 'Shelf';

  if (books.length === 0) return null;

  return (
    <section className="border-b border-[#E2DDD3] bg-white py-9 sm:py-11">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header + View Switcher */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#787268] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#B48A3E]" />
              <span>Interactive Display Shelf</span>
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
              Academic Boards &amp; Reading Tracks
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Shelf display mode"
              className="inline-flex items-center p-1 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]"
            >
              <button
                type="button"
                onClick={() => setViewMode('ledge')}
                aria-pressed={viewMode === 'ledge'}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'ledge'
                    ? 'bg-[#1F4E46] text-white shadow-sm'
                    : 'text-[#4A463F] hover:text-[#1A1917]'
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Display Ledge</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('spines')}
                aria-pressed={viewMode === 'spines'}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'spines'
                    ? 'bg-[#1F4E46] text-white shadow-sm'
                    : 'text-[#4A463F] hover:text-[#1A1917]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>3D Spine Rack</span>
              </button>
            </div>

            <Link
              to={`/categories/${activeShelfSlug}`}
              className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Open full {activeTrackLabel} shelf</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Interactive Board Tabs with Spring Motion Indicator */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-5">
          {HOME_SHELF_TRACKS.map((track) => {
            const isActive = activeShelfSlug === track.slug;
            return (
              <button
                key={track.slug}
                type="button"
                onClick={() => {
                  setActiveShelfSlug(track.slug);
                  setPulledSpineId(null);
                }}
                className={`relative min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#1F4E46] text-white'
                    : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917] hover:text-[#1A1917]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="home-shelf-tab-bg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[7px] bg-[#1F4E46] -z-0"
                  />
                )}
                <span className="relative z-10">{track.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode 1: Display Ledge with Physical Walnut Shelf Underneath */}
        {viewMode === 'ledge' ? (
          <div key={`ledge-${activeShelfSlug}`} className="shelf-panel-enter">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7 pb-3">
              {ledgeBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  activeBookId={activeBookId}
                  onActivate={onActivateBook}
                />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="hidden md:flex h-4 rounded-sm display-ledge-plank border-t border-[#A6784D]/55 items-center justify-between px-10 mt-1"
            >
              <span className="w-16 h-0.5 rounded-full bg-[#E5C687]/35" />
              <span className="w-24 h-0.5 rounded-full bg-[#E5C687]/25" />
              <span className="w-16 h-0.5 rounded-full bg-[#E5C687]/35" />
            </div>
          </div>
        ) : (
          /* Mode 2: Compact Architectural Walnut 3D Spine Rack */
          <div
            key={`spines-${activeShelfSlug}`}
            className="rounded-2xl border-[3px] border-[#382312] walnut-cabinet-back shadow-xl overflow-hidden shelf-panel-enter"
          >
            <div className="h-3 bg-gradient-to-b from-[#4E331C] to-[#2B1A0D] border-b border-black/50 flex items-end justify-center px-6">
              <div className="w-full max-w-3xl h-[2px] rounded-full bg-gradient-to-r from-[#F7DAA2]/80 via-[#E5C687] to-[#F7DAA2]/80 shadow-[0_2px_14px_2px_rgba(229,198,135,0.4)]" />
            </div>

            <div className="px-4 sm:px-7 pt-5 pb-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#D7C39A]">
                <span className="uppercase tracking-[0.16em] font-medium">
                  {activeTrackLabel} Walnut Shelf · Click spine to pull forward, click again to open
                </span>
                <Link
                  to="/studio"
                  className="text-[#F4E6C3] hover:underline inline-flex items-center gap-1"
                >
                  <span>Full Cabinet in Studio</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="relative">
                <div
                  className="flex items-end gap-2 overflow-x-auto no-scrollbar pt-6 pb-0 px-3 min-h-[250px]"
                  style={{ perspective: '1200px' }}
                >
                  <div
                    aria-hidden="true"
                    className="shrink-0 w-2.5 h-24 rounded-t-sm bg-gradient-to-r from-[#8D682B] via-[#DFBC74] to-[#6E4F1E] shadow-md mr-0.5"
                  />
                  {spineBooks.map((book, idx) => {
                    const palette = getSpinePalette(book);
                    const spec = getBookSpineSpec(book, idx);
                    const isPulled = activeSpineBook?.id === book.id;
                    const isHovered = hoveredSpineId === book.id;
                    const elevated = isPulled || isHovered;
                    const transformStr = isPulled
                      ? 'translateY(-22px) translateZ(34px) rotateX(-6deg) rotateY(-20deg) scale(1.04)'
                      : isHovered
                      ? 'translateY(-12px) translateZ(18px) rotateX(-3deg) rotateY(-12deg) scale(1.02)'
                      : `rotateZ(${spec.leanDeg}deg)`;

                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => {
                          if (isPulled) {
                            openBookWithTransition(book);
                          } else {
                            setPulledSpineId(book.id);
                          }
                        }}
                        onMouseEnter={() => setHoveredSpineId(book.id)}
                        onMouseLeave={() => setHoveredSpineId((cur) => (cur === book.id ? null : cur))}
                        aria-label={`Pull ${book.title} spine`}
                        aria-pressed={isPulled}
                        style={{
                          height: `${Math.max(195, spec.heightPx - 14)}px`,
                          width: `${spec.widthPx}px`,
                          transform: transformStr,
                          transformStyle: 'preserve-3d',
                          transformOrigin: 'bottom center',
                        }}
                        className={`shrink-0 relative cursor-pointer transition-all duration-300 ease-out focus-visible:outline-none ${
                          elevated ? 'z-30' : 'z-10'
                        }`}
                      >
                        {/* Solid Top Ribbed Page Block */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 -top-[16px] h-[32px] paper-block-ribbed"
                          style={{
                            transformOrigin: 'center center',
                            transform: 'rotateX(90deg)',
                            borderTop: `2px solid ${palette.bg}`,
                            borderBottom: `2px solid ${palette.bg}`,
                            backgroundColor: spec.paperEdgeColor,
                            backfaceVisibility: 'visible',
                          }}
                        />
                        {/* Solid Bottom Ribbed Page Block */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 -bottom-[16px] h-[32px] paper-block-ribbed"
                          style={{
                            transformOrigin: 'center center',
                            transform: 'rotateX(-90deg)',
                            borderTop: `2px solid ${palette.bg}`,
                            borderBottom: `2px solid ${palette.bg}`,
                            backgroundColor: spec.paperEdgeColor,
                            backfaceVisibility: 'visible',
                          }}
                        />
                        {/* Solid Inner Paper Core */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-[1px]"
                          style={{
                            transform: 'translateZ(0px)',
                            backgroundColor: spec.paperEdgeColor,
                            backfaceVisibility: 'visible',
                          }}
                        />
                        {/* Solid Left Board */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 -left-[16px] w-[32px]"
                          style={{
                            transformOrigin: 'center center',
                            transform: 'rotateY(-90deg)',
                            backgroundColor: palette.bg,
                            filter: 'brightness(0.85)',
                            backfaceVisibility: 'visible',
                          }}
                        />
                        {/* Solid Right Page Block */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 -right-[16px] w-[32px] paper-block-ribbed"
                          style={{
                            transformOrigin: 'center center',
                            transform: 'rotateY(90deg)',
                            borderLeft: `2px solid ${palette.bg}`,
                            borderRight: `2px solid ${palette.bg}`,
                            backfaceVisibility: 'visible',
                          }}
                        />
                        {/* Solid Back Edge */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0"
                          style={{
                            transform: 'rotateY(180deg) translateZ(16px)',
                            backgroundColor: palette.bg,
                            backfaceVisibility: 'visible',
                          }}
                        />
                        <div
                          style={{
                            backgroundColor: palette.bg,
                            color: palette.text,
                            transform: 'translateZ(16px)',
                          }}
                          className={`relative w-full h-full border-x border-t border-white/15 overflow-hidden flex flex-col items-center justify-between py-2.5 px-1.5 shadow-[4px_8px_18px_rgba(0,0,0,0.62)] ${
                            isPulled ? 'ring-2 ring-[#E5C687]' : ''
                          }`}
                        >
                          <div className="absolute inset-0 spine-cloth-curvature pointer-events-none" />
                          <span
                            className="relative z-10 w-4/5 h-[2px] rounded-full"
                            style={{ backgroundColor: palette.accent }}
                          />
                          <div className="relative z-10 flex-1 flex items-center justify-center overflow-hidden py-1">
                            <span
                              className="font-serif text-[11px] font-semibold tracking-wider leading-tight line-clamp-1 max-h-[138px]"
                              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                            >
                              {book.title}
                            </span>
                          </div>
                          <span className="relative z-10 font-mono text-[9px] font-semibold tabular-nums opacity-95">
                            ₹{book.priceInr || 399}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  <div
                    aria-hidden="true"
                    className="shrink-0 w-2.5 h-24 rounded-t-sm bg-gradient-to-r from-[#6E4F1E] via-[#DFBC74] to-[#8D682B] shadow-md ml-0.5"
                  />
                </div>
                <div className="relative z-20 h-5 rounded-sm walnut-plank-grain border-t border-[#9B6E44]/50" />
              </div>

              {activeSpineBook && (
                <div className="bg-[#132620]/90 border border-white/15 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-white">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 aspect-[3/4] rounded overflow-hidden shrink-0 border border-white/20 bg-[#243E37]">
                      <ProtectedImage
                        src={activeSpineBook.coverUrl}
                        alt={activeSpineBook.title}
                        fallbackTitle={activeSpineBook.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#D7C39A] truncate">
                        {activeSpineBook.categoryName} · {activeSpineBook.authorName}
                      </p>
                      <h3 className="font-serif text-base sm:text-lg font-semibold truncate">
                        {activeSpineBook.title}
                      </h3>
                      <p className="font-mono text-base font-bold text-[#F4E6C3] tabular-nums mt-0.5">
                        ₹{activeSpineBook.priceInr || 399}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openBookWithTransition(activeSpineBook)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Open &amp; Buy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addToBag(activeSpineBook)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{isInBag(activeSpineBook.id) ? 'Add +1 Bag' : 'Add to Bag'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
