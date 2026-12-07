import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, Calculator, CheckCircle2, Compass, Headphones, Layers, Sparkles } from 'lucide-react';
import type { Author, Book, Category, Collection, SiteSettings } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { computeRecommendations, isValidEmail } from '../utils/discovery';
import { useAuth } from '../context/AuthContext';
import { BookCard } from '../components/BookCard';
import { HeroBookShowcase } from '../components/HeroBookShowcase';
import { ProtectedImage } from '../components/ProtectedImage';

interface HomePayload {
  settings: SiteSettings;
  featuredBooks: Book[];
  recentBooks: Book[];
  trendingBooks: Book[];
  categories: Category[];
  authors: Author[];
  collections: Collection[];
}

const SHELF_TRACKS = [
  { slug: 'ssc-books', label: '10th TG SSC' },
  { slug: 'cbse-books', label: 'CBSE Books' },
  { slug: 'ncert-books', label: 'NCERT Books' },
  { slug: 'neet-books', label: 'NEET Prep' },
  { slug: 'telangana-education-books', label: 'Telangana Editions' },
  { slug: 'indian-novels', label: 'Indian Novels' },
  { slug: 'indian-magazines', label: 'Indian Magazines' },
] as const;

export const HomePage: React.FC = () => {
  const { savedEntries, user } = useAuth();
  const [data, setData] = useState<HomePayload | null>(null);
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [activeShelfSlug, setActiveShelfSlug] = useState<string>('ssc-books');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeBookId, setActiveBookId] = useState<number | null>(null);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  useEffect(() => {
    applySeo({
      title: 'Decent Book Store — Discover Books Worth Knowing',
      description: 'Explore books across genres, discover remarkable authors, and build personal reading collections.',
      canonicalPath: '/',
    });

    let mounted = true;
    Promise.all([
      apiFetch<HomePayload>('/api/home'),
      apiFetch<{ books: Book[] }>('/api/books?sort=popular').catch(() => ({ books: [] })),
    ])
      .then(([res, booksRes]) => {
        if (mounted) {
          setData(res);
          setAllBooks(booksRes.books || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || 'Unable to load the library right now.');
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const activeShelfBooks = useMemo(() => {
    const source = allBooks.length > 0
      ? allBooks
      : data
      ? Array.from(new Map([...data.featuredBooks, ...data.recentBooks, ...data.trendingBooks].map((b) => [b.id, b])).values())
      : [];
    return source.filter((b) => b.categorySlug === activeShelfSlug).slice(0, 4);
  }, [allBooks, data, activeShelfSlug]);

  const recommendations = useMemo(() => {
    if (!data) return [];
    const pool = [...data.featuredBooks, ...data.recentBooks, ...data.trendingBooks];
    const unique = Array.from(new Map(pool.map((b) => [b.id, b])).values());
    return computeRecommendations({
      books: unique,
      selectedGenres: user?.preferences?.favoriteGenres || [],
      selectedTopics: user?.preferences?.favoriteTopics || [],
      savedBookIds: savedEntries.map((e) => e.bookId),
      limit: 4,
    });
  }, [data, savedEntries, user]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterState('error');
      setNewsletterMsg('Please enter a valid email address.');
      return;
    }
    setNewsletterState('submitting');
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      setNewsletterState('success');
      setNewsletterMsg(res.message);
      setNewsletterEmail('');
    } catch (err: any) {
      setNewsletterState('error');
      setNewsletterMsg(err.message || 'Unable to subscribe.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="h-[380px] rounded-2xl bg-[#EFECE5] animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1917]">Unable to load the library</h1>
        <p className="mt-3 text-sm text-[#4A463F]">{error}</p>
      </div>
    );
  }

  const { settings } = data;

  return (
    <div>
      {settings.promoBannerEnabled && settings.promoBannerText && (
        <div className="bg-[#1F4E46] text-white text-xs text-center py-2 px-4">
          {settings.promoBannerText}
        </div>
      )}

      {/* 1. Editorial Hero Section + Interactive 3D Spotlight Shelf */}
      <section className="border-b border-[#E2DDD3] bg-[#F8F6F1] editorial-paper-texture">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-center">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#1F4E46] mb-3">
                Hyderabad&apos;s Curated Book Library
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.07] text-[#1A1917]">
                {settings.heroHeadline}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#4A463F] leading-relaxed max-w-xl">
                {settings.heroDescription}
              </p>
              <div className="mt-7 flex items-center gap-2.5 sm:gap-3">
                <Link
                  to="/discover"
                  className="min-h-[44px] px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] transition-colors text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shadow-sm"
                >
                  <span>Explore Books</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/studio"
                  className="min-h-[44px] px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] hover:border-[#1F4E46] hover:text-[#1F4E46] transition-colors text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#B48A3E]" />
                  <span>Open Reading Studio</span>
                </Link>
              </div>
              <div className="mt-7 pt-5 border-t border-[#E2DDD3]/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6A655D]">
                <span className="tabular-nums font-medium text-[#1A1917]">{data.categories.length} Curated Genres</span>
                <span aria-hidden="true" className="text-[#CFC8BA]">·</span>
                <span>10th TG SSC, CBSE, NCERT &amp; NEET</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#CFC8BA]">·</span>
                <span>Cash on Delivery</span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroBookShowcase
                books={data.featuredBooks}
                backdropUrl={settings.heroImageUrl}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 1B. Interactive Board & Genre Quick Shelf */}
      {activeShelfBooks.length > 0 && (
        <section className="border-b border-[#E2DDD3] bg-white py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-[#787268] inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#B48A3E]" />
                  <span>Instant Shelf Explorer</span>
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                  Academic Boards &amp; Reading Tracks
                </h2>
              </div>
              <Link
                to={`/categories/${activeShelfSlug}`}
                className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Open full {SHELF_TRACKS.find((t) => t.slug === activeShelfSlug)?.label} shelf</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Interactive Shelf Tabs with Motion Indicator */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4">
              {SHELF_TRACKS.map((track) => {
                const isActive = activeShelfSlug === track.slug;
                return (
                  <button
                    key={track.slug}
                    type="button"
                    onClick={() => setActiveShelfSlug(track.slug)}
                    className={`relative min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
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

            <div
              key={activeShelfSlug}
              className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7 shelf-panel-enter"
            >
              {activeShelfBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  activeBookId={activeBookId}
                  onActivate={setActiveBookId}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 1C. Interactive Reading Studio Invitation */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="rounded-2xl border border-[#DDD6C8] editorial-dark-stage text-white p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-lg">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#D7C39A]">
              New Interactive Experience
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
              Step Inside the Interactive Reading Studio
            </h2>
            <p className="text-sm sm:text-base text-[#D6D3CB] leading-relaxed">
              Spin 3D hardcover editions under custom lighting, flip open two-page spreads with voice narration, pull book spines from the wooden rack, calculate your 10th SSC / NCERT / NEET study pace, and mix ambient monsoon focus audio.
            </p>
            <div className="pt-2">
              <Link
                to="/studio"
                className="min-h-[44px] px-6 py-3 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] transition-colors text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Launch Reading Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              {
                icon: BookOpen,
                title: '3D Workbench & Spreads',
                desc: 'Rotate covers 360°, adjust paper tint, listen aloud, and save study notes.',
              },
              {
                icon: Layers,
                title: 'Interactive Spine Shelf',
                desc: 'Sort, shuffle, and pull physical spines forward to inspect any volume.',
              },
              {
                icon: Calculator,
                title: 'Study Pace & Bundle Lab',
                desc: 'Dial in exam days & daily minutes to auto-assemble COD book sets.',
              },
              {
                icon: Headphones,
                title: 'Focus Timer & Audio',
                desc: 'Built-in 25m timer with live rain, hearth, and focus chord sliders.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to="/studio"
                  className="group p-4 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 transition-colors space-y-1.5"
                >
                  <Icon className="w-4 h-4 text-[#E5C687]" />
                  <h3 className="font-serif text-base font-semibold text-white group-hover:text-[#F4E6C3] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#C7D3CE] leading-relaxed">{item.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Featured Books */}
      {settings.showFeaturedSection && data.featuredBooks.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Editorial Selection</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                Featured Books
              </h2>
            </div>
            <Link
              to="/discover?featured=1"
              className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {data.featuredBooks.slice(0, 4).map((book) => (
              <BookCard
                key={book.id}
                book={book}
                activeBookId={activeBookId}
                onActivate={setActiveBookId}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Popular Categories */}
      {settings.showCategoriesSection && data.categories.length > 0 && (
        <section className="border-y border-[#E2DDD3] bg-[#EFECE5]/45 py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Browse by Discipline</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                  Popular Categories
                </h2>
              </div>
              <Link
                to="/categories"
                className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>All {data.categories.length} categories</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {data.categories.slice(0, 8).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/categories/${cat.slug}`}
                  className="group bg-white border border-[#E2DDD3] rounded-xl overflow-hidden hover:border-[#B48A3E]/60 transition-colors hover:shadow-sm flex items-center gap-3 p-2.5"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EFECE5] shrink-0 border border-[#E2DDD3]/70">
                    <ProtectedImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      fallbackTitle={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-serif text-sm font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors truncate">
                      {cat.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#787268] line-clamp-1">
                      {cat.description}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#1F4E46] tabular-nums">
                      {cat.bookCount ?? 0} {cat.bookCount === 1 ? 'book' : 'books'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Recently Added Books */}
      {settings.showRecentSection && data.recentBooks.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Fresh to the Catalog</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                Recently Added Books
              </h2>
            </div>
            <Link
              to="/discover?sort=newest"
              className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Browse newest</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {data.recentBooks.slice(0, 4).map((book) => (
              <BookCard
                key={book.id}
                book={book}
                activeBookId={activeBookId}
                onActivate={setActiveBookId}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. Trending Discoveries */}
      {settings.showTrendingSection && data.trendingBooks.length > 0 && (
        <section className="border-t border-[#E2DDD3] bg-white py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Most Explored</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                  Trending Discoveries
                </h2>
              </div>
              <Link
                to="/discover?sort=popular"
                className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>See popular</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
              {data.trendingBooks.slice(0, 4).map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  activeBookId={activeBookId}
                  onActivate={setActiveBookId}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Featured Authors */}
      {settings.showAuthorsSection && data.authors.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 border-t border-[#E2DDD3]">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Voices &amp; Thinkers</p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                Featured Authors
              </h2>
            </div>
            <Link
              to="/authors"
              className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Explore authors</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.authors.slice(0, 3).map((author) => (
              <Link
                key={author.id}
                to={`/authors/${author.slug}`}
                className="group p-4 bg-white border border-[#E2DDD3] rounded-xl hover:border-[#1F4E46]/50 transition-colors flex items-start gap-3.5"
              >
                <div className="w-12 h-12 rounded-full bg-[#EFECE5] border border-[#E2DDD3] shrink-0 overflow-hidden flex items-center justify-center font-serif text-base font-semibold text-[#1F4E46]">
                  {author.portraitUrl ? (
                    <ProtectedImage
                      src={author.portraitUrl}
                      alt={author.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{author.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-base font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors">
                    {author.name}
                  </h3>
                  <p className="text-xs text-[#787268] mt-0.5 truncate">
                    {author.expertise.slice(0, 2).join(' · ')}
                  </p>
                  <p className="text-xs text-[#4A463F] mt-1.5 line-clamp-2 leading-relaxed">
                    {author.biography}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 7. Curated Collections */}
      {settings.showCollectionsSection && data.collections.length > 0 && (
        <section className="border-y border-[#E2DDD3] bg-[#EFECE5]/45 py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Thematic Reading</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                  Curated Collections
                </h2>
              </div>
              <Link
                to="/collections"
                className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>All collections</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.collections.slice(0, 2).map((col) => (
                <Link
                  key={col.id}
                  to={`/collections/${col.slug}`}
                  className="group bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden hover:shadow-md transition-shadow grid grid-cols-1 sm:grid-cols-5"
                >
                  <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#EFECE5] overflow-hidden">
                    <ProtectedImage
                      src={col.coverUrl}
                      alt={col.name}
                      fallbackTitle={col.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="sm:col-span-3 p-4 sm:p-5 flex flex-col justify-between">
                    <div>
                      <span className="text-xs text-[#787268] tabular-nums">
                        {col.bookCount ?? col.books?.length ?? 0} curated books
                      </span>
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors mt-1">
                        {col.name}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#4A463F] line-clamp-2 leading-relaxed">
                        {col.description}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E46]">
                      Explore Collection <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Personalized Recommendations Preview */}
      {settings.showRecommendationsSection && recommendations.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
                Transparent Metadata Matching
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                Recommended For Your Curiosity
              </h2>
            </div>
            <Link
              to="/recommendations"
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E2DDD3] bg-white text-sm font-medium text-[#1A1917] hover:border-[#1F4E46] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-[#1F4E46]" />
              <span>Tailor Interests</span>
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {recommendations.map((rec) => (
              <BookCard
                key={rec.book.id}
                book={rec.book}
                reason={rec.reasons[0]}
                activeBookId={activeBookId}
                onActivate={setActiveBookId}
              />
            ))}
          </div>
        </section>
      )}

      {/* 9. Newsletter Subscription */}
      {settings.showNewsletterSection && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 text-center">
            <Sparkles className="w-5 h-5 text-[#1F4E46] mx-auto mb-3" aria-hidden="true" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917]">
              Receive Curated Reading Dispatches
            </h2>
            <p className="mt-2 text-sm text-[#4A463F] max-w-lg mx-auto leading-relaxed">
              Occasional notes on newly cataloged titles, thematic book lists, and author spotlights. No noise, unsubscribe anytime.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="mt-6 max-w-md mx-auto flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="home-newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="home-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm text-[#1A1917] placeholder:text-[#787268] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]"
              />
              <button
                type="submit"
                disabled={newsletterState === 'submitting'}
                className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {newsletterState === 'submitting' ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
            {newsletterState === 'success' && (
              <p className="mt-3 text-xs text-[#1F4E46] font-medium inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{newsletterMsg}</span>
              </p>
            )}
            {newsletterState === 'error' && (
              <p className="mt-3 text-xs text-[#B91C1C] font-medium">{newsletterMsg}</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
