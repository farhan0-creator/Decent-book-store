import React, { useMemo, useState } from 'react';
import { BookOpen, Check, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import type { Book } from '../../types';
import { calculateStudyPlan } from '../../utils/studioLogic';
import { useBag } from '../../context/BagContext';
import { ProtectedImage } from '../ProtectedImage';

interface StudioStudyPlannerProps {
  books: Book[];
  onInspectBook: (book: Book) => void;
}

const PLANNER_TRACKS = [
  { slug: 'ssc-books', label: '10th TG SSC Subjects' },
  { slug: 'cbse-books', label: 'CBSE Board Prep' },
  { slug: 'ncert-books', label: 'NCERT Foundation' },
  { slug: 'neet-books', label: 'NEET Medical Entrance' },
  { slug: 'telangana-education-books', label: 'Telangana Editions' },
  { slug: 'indian-novels', label: 'Indian Literature' },
  { slug: 'indian-magazines', label: 'Current Affairs & Magazines' },
];

export const StudioStudyPlanner: React.FC<StudioStudyPlannerProps> = ({ books, onInspectBook }) => {
  const { addManyToBag } = useBag();
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(['ssc-books', 'ncert-books']);
  const [examDays, setExamDays] = useState(45);
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [planSavedMsg, setPlanSavedMsg] = useState('');

  const plan = useMemo(
    () =>
      calculateStudyPlan({
        books,
        selectedCategorySlugs: selectedSlugs,
        examDays,
        dailyMinutes,
      }),
    [books, selectedSlugs, examDays, dailyMinutes]
  );

  const toggleTrack = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleSavePlan = () => {
    try {
      window.localStorage.setItem(
        'dbs_study_plan_v1',
        JSON.stringify({ selectedSlugs, examDays, dailyMinutes, updatedAt: new Date().toISOString() })
      );
      setPlanSavedMsg('Study plan saved to this browser.');
      window.setTimeout(() => setPlanSavedMsg(''), 2500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Configuration Controls */}
      <div className="lg:col-span-5 bg-white border border-[#E2DDD3] rounded-2xl p-5 space-y-5">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1A1917]">
            Exam &amp; Reading Plan Builder
          </h2>
          <p className="text-xs text-[#4A463F] mt-1 leading-relaxed">
            Toggle your boards or reading tracks, dial in your schedule, and build a matched Cash on Delivery book bundle.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">
            Select Subjects &amp; Tracks
          </p>
          <div className="flex flex-wrap gap-2">
            {PLANNER_TRACKS.map((track) => {
              const active = selectedSlugs.includes(track.slug);
              return (
                <button
                  key={track.slug}
                  type="button"
                  onClick={() => toggleTrack(track.slug)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                      : 'bg-[#F8F6F1] border-[#E2DDD3] text-[#4A463F] hover:text-[#1A1917]'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  <span>{track.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 pt-3 border-t border-[#EFECE5]">
          <label className="block text-xs text-[#4A463F]">
            <span className="flex justify-between font-medium text-[#1A1917] mb-1.5">
              <span>Target Horizon (Days)</span>
              <span className="font-mono text-[#1F4E46] tabular-nums">{examDays} days</span>
            </span>
            <input
              type="range"
              min={7}
              max={180}
              value={examDays}
              onChange={(e) => setExamDays(Number(e.target.value))}
              aria-label="Days until exam or reading goal"
              className="w-full accent-[#1F4E46]"
            />
          </label>

          <label className="block text-xs text-[#4A463F]">
            <span className="flex justify-between font-medium text-[#1A1917] mb-1.5">
              <span>Daily Study Time</span>
              <span className="font-mono text-[#1F4E46] tabular-nums">{dailyMinutes} min / day</span>
            </span>
            <input
              type="range"
              min={15}
              max={240}
              step={15}
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              aria-label="Daily reading minutes"
              className="w-full accent-[#1F4E46]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={plan.matchedBooks.length === 0}
            onClick={() => addManyToBag(plan.matchedBooks)}
            className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold hover:bg-[#173B35] disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Add {plan.matchedBooks.length}-Book Bundle to Bag</span>
          </button>
          <button
            type="button"
            onClick={handleSavePlan}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-semibold text-[#1A1917] hover:border-[#1F4E46]"
          >
            Save Plan
          </button>
        </div>
        {planSavedMsg && <p className="text-xs font-medium text-[#1F4E46]">{planSavedMsg}</p>}
      </div>

      {/* Live Metrics + Matched Editions */}
      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#787268]">Daily Target</p>
            <p className="font-serif text-2xl font-semibold text-[#1A1917] mt-1 tabular-nums">
              {plan.pagesPerDay} <span className="text-xs font-sans font-normal text-[#787268]">pgs/day</span>
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#787268]">Study Pace</p>
            <p className="font-serif text-2xl font-semibold text-[#1F4E46] mt-1">{plan.paceLabel}</p>
          </div>
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#787268]">Est. Syllabus</p>
            <p className="font-serif text-2xl font-semibold text-[#1A1917] mt-1 tabular-nums">
              {plan.estimatedPages} <span className="text-xs font-sans font-normal text-[#787268]">pgs</span>
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#787268]">Bundle COD</p>
            <p className="font-mono text-2xl font-semibold text-[#1F4E46] mt-1 tabular-nums">
              ₹{plan.totalPriceInr}
            </p>
          </div>
        </div>

        <div className="bg-[#EFECE5]/65 border border-[#E2DDD3] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-2 text-[#1A1917] font-medium">
            <Truck className="w-4 h-4 text-[#1F4E46]" />
            {plan.freeDeliveryEligible
              ? 'This bundle qualifies for Free Express Cash on Delivery!'
              : `Add ₹${plan.amountToFreeDelivery} more to unlock Free Express Delivery.`}
          </span>
          <span className="font-mono text-[#1F4E46] tabular-nums">
            {plan.minutesPerBookWeekly} min/book weekly
          </span>
        </div>

        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#1A1917] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B48A3E]" />
              <span>Matched Editions ({plan.matchedBooks.length})</span>
            </h3>
            <span className="text-xs text-[#787268]">Click any book to inspect in 3D</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plan.matchedBooks.map((book) => (
              <div
                key={book.id}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1]/70 hover:border-[#1F4E46] transition-colors"
              >
                <div className="w-11 aspect-[3/4] rounded-md overflow-hidden bg-[#EFECE5] shrink-0">
                  <ProtectedImage
                    src={book.coverUrl}
                    alt={book.title}
                    fallbackTitle={book.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-sm font-semibold text-[#1A1917] truncate">
                    {book.title}
                  </p>
                  <p className="text-[11px] text-[#787268] truncate">
                    {book.categoryName} · ₹{book.priceInr || 399}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectBook(book)}
                  aria-label={`Inspect ${book.title} in workbench`}
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium text-[#1F4E46] hover:border-[#1F4E46] inline-flex items-center gap-1 shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>View</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
