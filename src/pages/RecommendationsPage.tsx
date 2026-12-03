import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, RotateCcw } from 'lucide-react';
import type { Book, Category } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { computeRecommendations } from '../utils/discovery';
import { useAuth } from '../context/AuthContext';
import { BookCard } from '../components/BookCard';

export const RecommendationsPage: React.FC = () => {
  const { user, savedEntries } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    user?.preferences?.favoriteGenres || []
  );
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    user?.preferences?.favoriteTopics || []
  );

  useEffect(() => {
    applySeo({
      title: 'Book Recommendations — Personalized by Metadata',
      description: 'Discover tailored book recommendations based on your selected genres, topics, and saved library.',
      canonicalPath: '/recommendations',
    });

    Promise.all([
      apiFetch<{ books: Book[] }>('/api/books'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
    ])
      .then(([booksRes, catsRes]) => {
        setBooks(booksRes.books);
        setCategories(catsRes.categories);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const allTopics = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => [...b.topics, ...b.themes].forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [books]);

  const toggleGenre = (slug: string) => {
    setSelectedGenres((prev) =>
      prev.includes(slug) ? prev.filter((g) => g !== slug) : [...prev, slug]
    );
  };

  const toggleTopic = (topic: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const results = useMemo(
    () =>
      computeRecommendations({
        books,
        selectedGenres,
        selectedTopics,
        savedBookIds: savedEntries.map((e) => e.bookId),
        limit: 8,
      }),
    [books, selectedGenres, selectedTopics, savedEntries]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
          Rule-Based Metadata Discovery
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          Book Recommendations
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
          Select genres and topics that spark your curiosity. Every recommendation is transparently matched against book subjects, themes, and your saved library.
        </p>
      </div>

      {/* Interest Selection Panel */}
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 sm:p-6 mb-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1A1917]">
            <Compass className="w-4 h-4 text-[#1F4E46]" />
            <span>Your Reading Interests</span>
          </div>
          {(selectedGenres.length > 0 || selectedTopics.length > 0) && (
            <button
              type="button"
              onClick={() => {
                setSelectedGenres([]);
                setSelectedTopics([]);
              }}
              className="text-xs font-medium text-[#787268] hover:text-[#1A1917] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset selections</span>
            </button>
          )}
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">
            Preferred Genres
          </h2>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const active = selectedGenres.includes(c.slug);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleGenre(c.slug)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#1F4E46] text-white border-[#1F4E46]'
                      : 'bg-[#F8F6F1] text-[#4A463F] border-[#E2DDD3] hover:border-[#1A1917]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">
            Topics &amp; Themes
          </h2>
          <div className="flex flex-wrap gap-2">
            {allTopics.slice(0, 18).map((t) => {
              const active = selectedTopics.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTopic(t)}
                  aria-pressed={active}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#1F4E46] text-white border-[#1F4E46]'
                      : 'bg-[#F8F6F1] text-[#4A463F] border-[#E2DDD3] hover:border-[#1A1917]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {savedEntries.length > 0 && (
          <p className="text-xs text-[#4A463F] pt-3 border-t border-[#EFECE5]">
            Also factoring in {savedEntries.length} {savedEntries.length === 1 ? 'book' : 'books'} currently in{' '}
            <Link to="/library" className="text-[#1F4E46] font-medium underline">
              My Library
            </Link>
            .
          </p>
        )}
      </div>

      {/* Recommendations Results */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
          <h2 className="font-serif text-xl font-semibold">No additional recommendations right now</h2>
          <p className="mt-2 text-sm text-[#4A463F]">
            You may have already saved every matching book. Try selecting another topic or browsing the full catalog.
          </p>
          <Link
            to="/discover"
            className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-medium"
          >
            Browse All Books
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-7">
          {results.map((rec) => (
            <BookCard
              key={rec.book.id}
              book={rec.book}
              reason={rec.reasons.join(' · ')}
            />
          ))}
        </div>
      )}
    </div>
  );
};
