import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, Dices, Layers, ShoppingBag } from 'lucide-react';
import type { Book } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { useBag } from '../context/BagContext';
import { CodOrderModal } from '../components/CodOrderModal';
import { StudioAmbientDock } from '../components/studio/StudioAmbientDock';
import { StudioWorkbench } from '../components/studio/StudioWorkbench';
import { StudioSpineShelf } from '../components/studio/StudioSpineShelf';
import { StudioStudyPlanner } from '../components/studio/StudioStudyPlanner';
import { StudioCompareRoulette } from '../components/studio/StudioCompareRoulette';

type StudioTab = 'workbench' | 'shelf' | 'planner' | 'compare';

export const ReadingStudioPage: React.FC = () => {
  const { totalCount, openDrawer } = useBag();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<StudioTab>('workbench');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [orderBook, setOrderBook] = useState<Book | null>(null);

  useEffect(() => {
    applySeo({
      title: 'Interactive Reading Studio — Decent Book Store',
      description:
        'Rotate 3D book editions, read spreads aloud, explore interactive spines, plan 10th SSC/CBSE/NCERT/NEET study bundles, and mix focus soundscapes.',
      canonicalPath: '/studio',
    });

    let mounted = true;
    apiFetch<{ books: Book[] }>('/api/books?sort=popular')
      .then((res) => {
        if (!mounted) return;
        const published = (res.books || []).filter((b) => b.isPublished);
        setBooks(published);
        setSelectedBook(published[0] || null);
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || 'Unable to load books for Reading Studio.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-28 rounded-2xl bg-[#EFECE5] animate-pulse" />
        <div className="h-[460px] rounded-2xl bg-[#EFECE5] animate-pulse" />
      </div>
    );
  }

  if (error || books.length === 0 || !selectedBook) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1917]">
          Interactive Reading Studio
        </h1>
        <p className="mt-3 text-sm text-[#4A463F]">
          {error || 'No books are currently available in the catalog.'}
        </p>
      </div>
    );
  }

  const handleInspectBook = (book: Book) => {
    setSelectedBook(book);
    setActiveTab('workbench');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Studio Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#1F4E46]">
            Hands-On Literary Workspace
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            Interactive Reading Studio
          </h1>
          <p className="mt-2 text-sm text-[#4A463F] max-w-2xl leading-relaxed">
            Spin 3D hardcover editions, turn open-book spreads with read-aloud narration, pull spines off the shelf, build exam study bundles, and mix ambient audio.
          </p>
        </div>

        <button
          type="button"
          onClick={openDrawer}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start md:self-auto whitespace-nowrap shadow-sm"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Reading Bag ({totalCount})</span>
        </button>
      </header>

      {/* Studio Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Reading Studio Modules"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {[
          { id: 'workbench', label: '3D Workbench & Spread', icon: BookOpen },
          { id: 'shelf', label: 'Interactive Spine Shelf', icon: Layers },
          { id: 'planner', label: 'Exam & Study Planner', icon: Calculator },
          { id: 'compare', label: 'Compare & Roulette', icon: Dices },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(tab.id as StudioTab)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1F4E46] border-[#1F4E46] text-white shadow-sm'
                  : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917] hover:text-[#1A1917]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Persistent Focus Timer & Ambient Soundscape Mixer */}
      <StudioAmbientDock />

      {/* Active Studio Workspace */}
      <div key={activeTab} className="shelf-panel-enter">
        {activeTab === 'workbench' && (
          <StudioWorkbench
            books={books}
            selectedBook={selectedBook}
            onSelectBook={setSelectedBook}
            onBuyCod={setOrderBook}
          />
        )}
        {activeTab === 'shelf' && (
          <StudioSpineShelf
            books={books}
            selectedBookId={selectedBook.id}
            onInspectInWorkbench={handleInspectBook}
            onBuyCod={setOrderBook}
          />
        )}
        {activeTab === 'planner' && (
          <StudioStudyPlanner books={books} onInspectBook={handleInspectBook} />
        )}
        {activeTab === 'compare' && (
          <StudioCompareRoulette
            books={books}
            onInspectBook={handleInspectBook}
            onBuyCod={setOrderBook}
          />
        )}
      </div>

      <CodOrderModal book={orderBook} open={Boolean(orderBook)} onClose={() => setOrderBook(null)} />
    </div>
  );
};
