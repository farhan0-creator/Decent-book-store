import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Banknote, BookOpen, Lamp, ShoppingBag, Shuffle } from 'lucide-react';
import type { Book } from '../../types';
import {
  getBookSpineSpec,
  getSpinePalette,
  sortShelfBooks,
  type ShelfSortMode,
} from '../../utils/studioLogic';
import { useBag } from '../../context/BagContext';
import { useBookTransition } from '../../context/BookTransitionContext';
import { ProtectedImage } from '../ProtectedImage';

interface StudioSpineShelfProps {
  books: Book[];
  selectedBookId: number;
  onBuyCod: (book: Book) => void;
}

type ShelfLampMood = 'amber' | 'brass' | 'moonlight';

const LAMP_STYLES: Record<
  ShelfLampMood,
  { label: string; glow: string; barColor: string }
> = {
  amber: {
    label: 'Warm Gallery',
    glow: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(242, 198, 122, 0.34) 0%, rgba(180, 138, 62, 0.12) 48%, transparent 78%)',
    barColor: 'from-[#F7DAA2]/90 via-[#E5C687]/95 to-[#F7DAA2]/90',
  },
  brass: {
    label: 'Brass Study',
    glow: 'radial-gradient(ellipse 85% 60% at 50% 0%, rgba(255, 224, 158, 0.38) 0%, rgba(212, 165, 86, 0.14) 50%, transparent 80%)',
    barColor: 'from-[#FFE8B8]/95 via-[#D7A94E] to-[#FFE8B8]/95',
  },
  moonlight: {
    label: 'Evening Archive',
    glow: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(173, 212, 200, 0.25) 0%, rgba(45, 96, 86, 0.14) 50%, transparent 80%)',
    barColor: 'from-[#CBE4DC]/80 via-[#88B5A7]/90 to-[#CBE4DC]/80',
  },
};

export const StudioSpineShelf: React.FC<StudioSpineShelfProps> = ({
  books,
  selectedBookId,
  onBuyCod,
}) => {
  const { addToBag, isInBag } = useBag();
  const { openBookWithTransition } = useBookTransition();
  const [sortMode, setSortMode] = useState<ShelfSortMode>('board');
  const [boardFilter, setBoardFilter] = useState<string>('all');
  const [pulledBookId, setPulledBookId] = useState<number>(selectedBookId);
  const [hoveredBookId, setHoveredBookId] = useState<number | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [lampMood, setLampMood] = useState<ShelfLampMood>('amber');

  const visibleSpines = useMemo(() => {
    const filtered =
      boardFilter === 'all'
        ? books
        : books.filter((b) => b.categorySlug === boardFilter);
    const sorted = sortShelfBooks(filtered, sortMode);
    if (shuffleSeed === 0) return sorted.slice(0, 16);
    return [...sorted]
      .sort((a, b) => ((a.id * 37 + shuffleSeed * 13) % 97) - ((b.id * 37 + shuffleSeed * 13) % 97))
      .slice(0, 16);
  }, [books, boardFilter, sortMode, shuffleSeed]);

  const pulledBook =
    visibleSpines.find((b) => b.id === pulledBookId) || visibleSpines[0] || books[0];

  const activeFocusId = hoveredBookId ?? pulledBook?.id ?? null;
  const lampCfg = LAMP_STYLES[lampMood];

  return (
    <div className="space-y-5">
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
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                boardFilter === item.slug
                  ? 'bg-[#1F4E46] text-white'
                  : 'bg-[#F8F6F1] text-[#4A463F] hover:text-[#1A1917]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setLampMood((m) => (m === 'amber' ? 'brass' : m === 'brass' ? 'moonlight' : 'amber'))
            }
            className="min-h-[36px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] hover:border-[#B48A3E] text-xs font-medium text-[#1A1917] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Lamp className="w-3.5 h-3.5 text-[#B48A3E]" />
            <span>{lampCfg.label}</span>
          </button>

          <label htmlFor="shelf-sort-select" className="text-xs text-[#787268] sr-only">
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
            className="min-h-[36px] px-3 rounded-lg border border-[#E2DDD3] bg-white hover:border-[#1F4E46] text-xs font-medium text-[#1A1917] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#1F4E46]" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {/* Realistic Architectural Walnut Bookshelf Cabinet */}
      <div className="relative rounded-2xl border-[3px] border-[#382312] walnut-cabinet-back shadow-2xl overflow-hidden">
        {/* Top Cornice Lip + Warm Overhead Shelf LED Strip */}
        <div className="relative z-20 h-4 bg-gradient-to-b from-[#4E331C] to-[#2B1A0D] border-b border-black/50 flex items-end justify-center px-6">
          <div
            className={`w-full max-w-4xl h-[3px] rounded-full bg-gradient-to-r ${lampCfg.barColor} shadow-[0_2px_18px_3px_rgba(229,198,135,0.45)]`}
          />
        </div>

        {/* Downward Shelf Light Cone */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-4 h-72 pointer-events-none z-0 transition-opacity duration-300"
          style={{ background: lampCfg.glow }}
        />

        <div className="relative z-10 px-4 sm:px-8 pt-4 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[#E5C687] font-medium">
              Walnut Cabinet Shelf · Click a spine to pull · Click again to open
            </p>
            <span className="text-[11px] text-[#C7BFAE]">
              Tip: Click a pulled spine again to open its buying page
            </span>
          </div>

          {/* 3D Perspective Shelf Row (Solid 6-Face Volumes) */}
          <div className="relative">
            <div
              className="flex items-end gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pt-8 pb-0 px-3 sm:px-5 min-h-[275px]"
              style={{ perspective: '1300px' }}
            >
              {/* Left Brushed Brass Bookend */}
              <div
                aria-hidden="true"
                className="shrink-0 w-3 h-28 rounded-t-sm bg-gradient-to-r from-[#8D682B] via-[#DFBC74] to-[#6E4F1E] shadow-lg border-t border-[#F7DAA2]/60 mr-0.5"
              />

              {visibleSpines.map((book, idx) => {
                const palette = getSpinePalette(book);
                const spec = getBookSpineSpec(book, idx);
                const isPulled = pulledBook?.id === book.id;
                const isHovered = hoveredBookId === book.id;
                const isElevated = isPulled || isHovered;
                const isDimmed = activeFocusId !== null && activeFocusId !== book.id;

                const rotateDeg = isElevated ? (isPulled ? -2 : -1) : spec.leanDeg;
                const transformStr = isPulled
                  ? `translateY(-22px) translateZ(34px) rotateX(-6deg) rotateY(-20deg) rotateZ(${rotateDeg}deg) scale(1.04)`
                  : isHovered
                  ? `translateY(-12px) translateZ(18px) rotateX(-3deg) rotateY(-12deg) rotateZ(${rotateDeg}deg) scale(1.02)`
                  : `translateY(0px) translateZ(0px) rotateZ(${rotateDeg}deg)`;

                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => {
                      if (isPulled) {
                        openBookWithTransition(book);
                      } else {
                        setPulledBookId(book.id);
                      }
                    }}
                    onMouseEnter={() => setHoveredBookId(book.id)}
                    onMouseLeave={() => setHoveredBookId((cur) => (cur === book.id ? null : cur))}
                    aria-label={`Pull ${book.title} spine from shelf`}
                    aria-pressed={isPulled}
                    style={{
                      height: `${spec.heightPx}px`,
                      width: `${spec.widthPx}px`,
                      transform: transformStr,
                      transformStyle: 'preserve-3d',
                      transformOrigin: 'bottom center',
                    }}
                    className={`group shrink-0 relative cursor-pointer transition-all duration-300 ease-out focus-visible:outline-none ${
                      isElevated ? 'z-30' : 'z-10'
                    } ${isDimmed ? 'opacity-80 brightness-90' : 'opacity-100'}`}
                  >
                    {/* Solid Top Ribbed Page Block (Flush z = -18px..+18px) */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 -top-[18px] h-[36px] paper-block-ribbed"
                      style={{
                        transformOrigin: 'center center',
                        transform: 'rotateX(90deg)',
                        borderTop: `2px solid ${palette.bg}`,
                        borderBottom: `2px solid ${palette.bg}`,
                        backgroundColor: spec.paperEdgeColor,
                        backfaceVisibility: 'visible',
                      }}
                    >
                      <span
                        className="absolute bottom-0 inset-x-1 h-[3px]"
                        style={{ backgroundColor: spec.headbandColor }}
                      />
                    </div>

                    {/* Solid Bottom Page Block (Flush z = -18px..+18px) */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[18px] h-[36px] paper-block-ribbed"
                      style={{
                        transformOrigin: 'center center',
                        transform: 'rotateX(-90deg)',
                        borderTop: `2px solid ${palette.bg}`,
                        borderBottom: `2px solid ${palette.bg}`,
                        backgroundColor: spec.paperEdgeColor,
                        backfaceVisibility: 'visible',
                      }}
                    />

                    {/* Solid Inner Paper Core Plane */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-[1px]"
                      style={{
                        transform: 'translateZ(0px)',
                        backgroundColor: spec.paperEdgeColor,
                        backfaceVisibility: 'visible',
                      }}
                    />

                    {/* Solid Left Cover Board (Flush z = -18px..+18px) */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 -left-[18px] w-[36px]"
                      style={{
                        transformOrigin: 'center center',
                        transform: 'rotateY(-90deg)',
                        backgroundColor: palette.bg,
                        filter: 'brightness(0.85)',
                        backfaceVisibility: 'visible',
                      }}
                    />

                    {/* Solid Right Side Cover & Ribbed Pages (Flush z = -18px..+18px) */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 -right-[18px] w-[36px] paper-block-ribbed"
                      style={{
                        transformOrigin: 'center center',
                        transform: 'rotateY(90deg)',
                        borderLeft: `2px solid ${palette.bg}`,
                        borderRight: `2px solid ${palette.bg}`,
                        backfaceVisibility: 'visible',
                      }}
                    />

                    {/* Solid Back Spine Edge */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        transform: 'rotateY(180deg) translateZ(18px)',
                        backgroundColor: palette.bg,
                        backfaceVisibility: 'visible',
                      }}
                    />

                    {isPulled && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-4 right-2 w-2 h-5 rounded-t-sm bg-[#B48A3E] shadow-sm z-40"
                        style={{ transform: 'translateZ(19px)' }}
                      />
                    )}

                    {/* Realistic Ribbed Hardcover Spine Face (z = +18px) */}
                    <div
                      style={{
                        backgroundColor: palette.bg,
                        color: palette.text,
                        transform: 'translateZ(18px)',
                      }}
                      className={`relative w-full h-full border-x border-t border-white/15 overflow-hidden flex flex-col items-center justify-between py-3 px-1.5 shadow-[4px_8px_18px_rgba(0,0,0,0.62)] ${
                        spec.textureKind === 'leather'
                          ? 'spine-texture-leather'
                          : spec.textureKind === 'buckram'
                          ? 'spine-texture-buckram'
                          : ''
                      } ${
                        isPulled
                          ? 'ring-2 ring-[#E5C687] shadow-[0_22px_34px_rgba(0,0,0,0.78)]'
                          : ''
                      }`}
                    >
                      <div className="absolute inset-0 spine-cloth-curvature pointer-events-none" />
                      <div className="absolute inset-y-0 left-[5px] w-px bg-black/30 pointer-events-none" />
                      <div className="absolute inset-y-0 right-[5px] w-px bg-white/10 pointer-events-none" />

                      <div className="relative z-10 w-full flex flex-col items-center gap-1 pt-0.5">
                        <span
                          className="w-4/5 h-[2px] rounded-full"
                          style={{ backgroundColor: palette.accent }}
                        />
                        {spec.bandPattern === 'triple' && (
                          <span
                            className="w-3/5 h-[1px] opacity-80"
                            style={{ backgroundColor: palette.accent }}
                          />
                        )}
                        {spec.bandPattern === 'classic' && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border opacity-85 mt-0.5"
                            style={{ borderColor: palette.accent }}
                          />
                        )}
                      </div>

                      <div className="relative z-10 flex-1 flex items-center justify-center overflow-hidden py-1.5">
                        <span
                          className="font-serif text-[11px] font-semibold tracking-wider leading-tight line-clamp-1 max-h-[148px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]"
                          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                        >
                          {book.title}
                        </span>
                      </div>

                      <div className="relative z-10 w-full flex flex-col items-center gap-1.5">
                        <span
                          className="w-4/5 h-[2px] rounded-full opacity-90"
                          style={{ backgroundColor: palette.accent }}
                        />
                        <span className="font-mono text-[9px] font-semibold tracking-tight opacity-95 tabular-nums">
                          ₹{book.priceInr || 399}
                        </span>
                      </div>
                    </div>

                    {/* Shelf Contact Shadow */}
                    <div
                      aria-hidden="true"
                      className={`absolute -bottom-1.5 inset-x-0.5 h-2 rounded-full bg-black/70 blur-[3px] transition-all duration-300 ${
                        isElevated ? 'opacity-90 scale-x-110' : 'opacity-60'
                      }`}
                    />
                  </button>
                );
              })}

              {/* Right Brushed Brass Bookend */}
              <div
                aria-hidden="true"
                className="shrink-0 w-3 h-28 rounded-t-sm bg-gradient-to-r from-[#6E4F1E] via-[#DFBC74] to-[#8D682B] shadow-lg border-t border-[#F7DAA2]/60 ml-0.5"
              />
            </div>

            {/* Heavy Beveled Solid Walnut Shelf Plank */}
            <div className="relative z-20 h-6 rounded-sm walnut-plank-grain border-t border-[#9B6E44]/50 flex items-center justify-between px-8">
              <span className="w-16 h-1 rounded-full bg-[#B48A3E]/30" />
              <span className="w-24 h-1 rounded-full bg-[#B48A3E]/25" />
              <span className="w-16 h-1 rounded-full bg-[#B48A3E]/30" />
            </div>
          </div>

          {/* Pulled Book Spotlight: Image, Book Name, Price & Buy */}
          {pulledBook && (
            <div className="mt-7 bg-[#132620]/90 border border-white/15 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center text-white shadow-xl">
              <div className="md:col-span-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => openBookWithTransition(pulledBook)}
                  aria-label={`Open ${pulledBook.title} book page to buy`}
                  className="group relative w-24 sm:w-28 aspect-[3/4] rounded-r-lg rounded-l-[3px] overflow-hidden border border-white/25 shadow-2xl bg-[#243E37] cursor-pointer transition-transform duration-300 hover:-translate-y-1 hover:rotate-[-2deg]"
                >
                  <ProtectedImage
                    src={pulledBook.coverUrl}
                    alt={pulledBook.title}
                    fallbackTitle={pulledBook.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 book-spine-sheen pointer-events-none" />
                </button>
              </div>

              <div className="md:col-span-5 space-y-2 min-w-0">
                <p className="text-xs text-[#D7C39A] truncate">
                  {pulledBook.categoryName} · {pulledBook.authorName}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold leading-snug text-white">
                  {pulledBook.title}
                </h3>
                <div className="inline-flex items-baseline gap-2.5 pt-0.5">
                  <span className="font-mono text-2xl font-bold text-[#F4E6C3] tabular-nums">
                    ₹{pulledBook.priceInr || 399}
                  </span>
                  <span className="text-xs text-[#C7D3CE]">Cash on Delivery</span>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-wrap md:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openBookWithTransition(pulledBook)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] text-xs font-bold inline-flex items-center gap-1.5 shadow-md whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Open &amp; Buy</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => addToBag(pulledBook)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isInBag(pulledBook.id) ? 'Add +1 Bag' : 'Add to Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onBuyCod(pulledBook)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white text-[#1A1917] hover:bg-[#F8F6F1] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Banknote className="w-3.5 h-3.5 text-[#1F4E46]" />
                  <span>Quick COD</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
