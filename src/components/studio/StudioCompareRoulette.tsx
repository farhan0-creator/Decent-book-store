import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Banknote, BookOpen, Dices, ShoppingBag, Sparkles } from 'lucide-react';
import type { Book } from '../../types';
import { compareTwoBooks, estimateBookPages } from '../../utils/studioLogic';
import { useBag } from '../../context/BagContext';
import { ProtectedImage } from '../ProtectedImage';

interface StudioCompareRouletteProps {
  books: Book[];
  onInspectBook: (book: Book) => void;
  onBuyCod: (book: Book) => void;
}

type RouletteMood = 'any' | 'academic' | 'literature' | 'budget';

export const StudioCompareRoulette: React.FC<StudioCompareRouletteProps> = ({
  books,
  onInspectBook,
  onBuyCod,
}) => {
  const { addToBag } = useBag();
  const [bookAId, setBookAId] = useState<number>(books[0]?.id ?? 0);
  const [bookBId, setBookBId] = useState<number>(books[1]?.id ?? books[0]?.id ?? 0);

  const [mood, setMood] = useState<RouletteMood>('any');
  const [drawnBook, setDrawnBook] = useState<Book | null>(books[2] || books[0] || null);
  const [drawPulse, setDrawPulse] = useState(0);

  const bookA = books.find((b) => b.id === bookAId) || books[0];
  const bookB = books.find((b) => b.id === bookBId) || books[1] || books[0];

  const comparison = useMemo(() => {
    if (!bookA || !bookB) return null;
    return compareTwoBooks(bookA, bookB);
  }, [bookA, bookB]);

  const moodPool = useMemo(() => {
    return books.filter((b) => {
      if (mood === 'academic') {
        return ['ssc-books', 'cbse-books', 'ncert-books', 'neet-books', 'telangana-education-books'].includes(
          b.categorySlug
        );
      }
      if (mood === 'literature') {
        return ['indian-novels', 'indian-magazines', 'international-novels', 'fiction', 'literature'].includes(
          b.categorySlug
        );
      }
      if (mood === 'budget') {
        return (b.priceInr || 399) <= 300;
      }
      return true;
    });
  }, [books, mood]);

  const handleDrawRandom = () => {
    const pool = moodPool.length > 0 ? moodPool : books;
    if (pool.length === 0) return;
    const candidates = pool.length > 1 && drawnBook ? pool.filter((b) => b.id !== drawnBook.id) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    setDrawnBook(picked);
    setDrawPulse((n) => n + 1);
  };

  if (!bookA || !bookB || !comparison) return null;

  return (
    <div className="space-y-8">
      {/* Side-by-Side Comparison Matrix */}
      <section className="bg-white border border-[#E2DDD3] rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1A1917]">
              Side-by-Side Edition Comparator
            </h2>
            <p className="text-xs text-[#4A463F] mt-1">
              Compare any two titles for syllabus overlap, pricing, and study focus before ordering.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const prevA = bookA.id;
              setBookAId(bookB.id);
              setBookBId(prevA);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] hover:border-[#1F4E46] text-xs font-semibold text-[#1A1917] inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#1F4E46]" />
            <span>Swap Sides</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { slot: 'Edition A', book: bookA, setId: setBookAId, uniqueTopics: comparison.uniqueTopicsA },
            { slot: 'Edition B', book: bookB, setId: setBookBId, uniqueTopics: comparison.uniqueTopicsB },
          ].map(({ slot, book, setId, uniqueTopics }) => {
            const isCheaper = comparison.cheaperBookId === book.id;
            return (
              <div
                key={slot}
                className="rounded-2xl border border-[#E2DDD3] bg-[#FAF7F0] p-4 sm:p-5 space-y-4"
              >
                <div>
                  <label
                    htmlFor={`compare-select-${slot}`}
                    className="block text-[11px] uppercase tracking-wider font-semibold text-[#787268] mb-1.5"
                  >
                    {slot}
                  </label>
                  <select
                    id={`compare-select-${slot}`}
                    value={book.id}
                    onChange={(e) => setId(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2DDD3] bg-white text-sm font-medium text-[#1A1917]"
                  >
                    {books.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title} (₹{opt.priceInr || 399})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-20 aspect-[3/4] rounded-lg overflow-hidden bg-[#EFECE5] shrink-0 border border-[#E2DDD3]">
                    <ProtectedImage
                      src={book.coverUrl}
                      alt={book.title}
                      fallbackTitle={book.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-[#787268]">{book.categoryName}</p>
                    <h3 className="font-serif text-lg font-semibold text-[#1A1917] leading-snug">
                      {book.title}
                    </h3>
                    <p className="text-xs text-[#4A463F]">By {book.authorName}</p>
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#1F4E46] tabular-nums">
                        ₹{book.priceInr || 399}
                      </span>
                      {isCheaper && comparison.priceDifferenceInr > 0 && (
                        <span className="text-[#1F4E46] font-medium">
                          Saves ₹{comparison.priceDifferenceInr}
                        </span>
                      )}
                      <span className="text-[#787268] tabular-nums">
                        · ~{estimateBookPages(book)} pages
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-[#4A463F] space-y-1.5 pt-3 border-t border-[#E2DDD3]">
                  <p>
                    <span className="font-semibold text-[#1A1917]">Publisher:</span>{' '}
                    {book.publisher || 'Decent Book Store Curated'}
                  </p>
                  <p>
                    <span className="font-semibold text-[#1A1917]">Distinct focus:</span>{' '}
                    {uniqueTopics.length > 0 ? uniqueTopics.slice(0, 4).join(' · ') : 'Identical topic set'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onInspectBook(book)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium text-[#1A1917] hover:border-[#1F4E46] inline-flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#1F4E46]" />
                    <span>Inspect 3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addToBag(book)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium text-[#1A1917] hover:border-[#1F4E46] inline-flex items-center gap-1.5"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#1F4E46]" />
                    <span>Add to Bag</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyCod(book)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-semibold hover:bg-[#173B35] inline-flex items-center gap-1.5"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Buy COD</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            <strong className="text-[#1A1917]">Shared topics &amp; themes:</strong>{' '}
            <span className="text-[#4A463F]">
              {comparison.sharedTopics.length > 0
                ? comparison.sharedTopics.join(' · ')
                : 'These two editions cover completely distinct subjects.'}
            </span>
          </span>
          <span className="font-mono font-semibold text-[#1F4E46] tabular-nums">
            Price gap: ₹{comparison.priceDifferenceInr}
          </span>
        </div>
      </section>

      {/* Discovery Roulette */}
      <section className="rounded-2xl border border-[#DDD6C8] editorial-dark-stage text-white p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-4">
          <p className="text-xs uppercase tracking-[0.18em] text-[#D7C39A] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Serendipity Engine</span>
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold">
            Not Sure What to Read Next?
          </h2>
          <p className="text-sm text-[#D6D3CB] leading-relaxed">
            Pick a reading mood and draw a real volume from Decent Book Store&apos;s curated library.
          </p>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'any', label: 'Any Mood' },
              { id: 'academic', label: 'Boards & NEET' },
              { id: 'literature', label: 'Novels & Magazines' },
              { id: 'budget', label: 'Under ₹300' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMood(opt.id as RouletteMood)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  mood === opt.id
                    ? 'bg-white text-[#1A1917] border-white'
                    : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDrawRandom}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] text-sm font-semibold inline-flex items-center gap-2 transition-transform active:scale-95"
          >
            <Dices className="w-4 h-4" />
            <span>Draw Random Book</span>
          </button>
        </div>

        {drawnBook && (
          <div
            key={`${drawnBook.id}-${drawPulse}`}
            className="lg:col-span-7 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5 shelf-panel-enter"
          >
            <div className="w-28 sm:w-32 aspect-[3/4] rounded-lg overflow-hidden shrink-0 border border-white/20 shadow-2xl bg-[#243E37]">
              <ProtectedImage
                src={drawnBook.coverUrl}
                alt={drawnBook.title}
                fallbackTitle={drawnBook.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
              <p className="text-xs text-[#D7C39A]">
                {drawnBook.categoryName} · {drawnBook.authorName}
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                {drawnBook.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#D6D3CB] line-clamp-3 leading-relaxed">
                {drawnBook.description}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => onInspectBook(drawnBook)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white text-[#1A1917] text-xs font-semibold hover:bg-[#F8F6F1]"
                >
                  Inspect in Workbench
                </button>
                <button
                  type="button"
                  onClick={() => addToBag(drawnBook)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/25 bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
                >
                  Add to Bag · ₹{drawnBook.priceInr || 399}
                </button>
                <button
                  type="button"
                  onClick={() => onBuyCod(drawnBook)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-semibold hover:bg-[#173B35]"
                >
                  Buy COD
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
