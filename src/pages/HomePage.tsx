import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { Author, Book, Category, Collection, SiteSettings } from '../types';
import { BRAND_GEO_FAQS, BRAND_IDENTITY, DISCOVERY_GUIDES } from '../data/brandKnowledge';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { computeRecommendations, isValidEmail } from '../utils/discovery';
import { useAuth } from '../context/AuthContext';
import { BookCard } from '../components/BookCard';
import { HeroBookShowcase } from '../components/HeroBookShowcase';
import { HomeInteractiveShelf } from '../components/home/HomeInteractiveShelf';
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

type DiscoveryTab = 'featured' | 'trending' | 'recent' | 'curated';

export const HomePage: React.FC = () => {
  const { savedEntries, user } = useAuth();
  const [data, setData] = useState<HomePayload | null>(null);
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>('featured');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeBookId, setActiveBookId] = useState<number | null>(null);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  useEffect(() => {
    applySeo({
      title: BRAND_IDENTITY.homeSeoTitle,
      description: BRAND_IDENTITY.homeSeoDescription,
      canonicalPath: '/',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      schema: {
        '@type': 'FAQPage',
        mainEntity: BRAND_GEO_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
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

  const shelfPool = useMemo(() => {
    if (allBooks.length > 0) return allBooks;
    if (!data) return [];
    return Array.from(
      new Map([...data.featuredBooks, ...data.recentBooks, ...data.trendingBooks].map((b) => [b.id, b])).values()
    );
  }, [allBooks, data]);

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

  const discoveryTabs = useMemo(() => {
    if (!data) return [];
    const tabs: Array<{
      id: DiscoveryTab;
      label: string;
      kicker: string;
      ctaLabel: string;
      ctaTo: string;
      books: Array<{ book: Book; reason?: string }>;
    }> = [];

    if (data.settings.showFeaturedSection && data.featuredBooks.length > 0) {
      tabs.push({
        id: 'featured',
        label: 'Featured Editions',
        kicker: 'Editorial Selection',
        ctaLabel: 'View all featured',
        ctaTo: '/discover?featured=1',
        books: data.featuredBooks.slice(0, 4).map((book) => ({ book })),
      });
    }
    if (data.settings.showTrendingSection && data.trendingBooks.length > 0) {
      tabs.push({
        id: 'trending',
        label: 'Trending Now',
        kicker: 'Most Explored',
        ctaLabel: 'See popular',
        ctaTo: '/discover?sort=popular',
        books: data.trendingBooks.slice(0, 4).map((book) => ({ book })),
      });
    }
    if (data.settings.showRecentSection && data.recentBooks.length > 0) {
      tabs.push({
        id: 'recent',
        label: 'Fresh Arrivals',
        kicker: 'New to Catalog',
        ctaLabel: 'Browse newest',
        ctaTo: '/discover?sort=newest',
        books: data.recentBooks.slice(0, 4).map((book) => ({ book })),
      });
    }
    if (data.settings.showRecommendationsSection && recommendations.length > 0) {
      tabs.push({
        id: 'curated',
        label: 'For Your Curiosity',
        kicker: 'Matched to Interests',
        ctaLabel: 'Tailor interests',
        ctaTo: '/recommendations',
        books: recommendations.map((r) => ({ book: r.book, reason: r.reasons[0] })),
      });
    }
    return tabs;
  }, [data, recommendations]);

  const activeDiscovery =
    discoveryTabs.find((t) => t.id === discoveryTab) || discoveryTabs[0] || null;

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

      {/* 1. Editorial Hero + True-3D Interactive Hardcover Pedestal */}
      <section className="border-b border-[#E2DDD3] bg-[#F8F6F1] editorial-paper-texture">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-center">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#1F4E46] mb-3">
                Decent Book Store · Hyderabad&apos;s Curated Library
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
                  <Layers className="w-4 h-4 text-[#B48A3E]" />
                  <span>Browse Spine Shelf</span>
                </Link>
              </div>
              <div className="mt-7 pt-5 border-t border-[#E2DDD3]/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6A655D]">
                <span className="tabular-nums font-medium text-[#1A1917]">
                  {data.categories.length} Curated Genres
                </span>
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

      {/* 2. Interactive Board & Walnut Spine Display Shelf */}
      <HomeInteractiveShelf
        books={shelfPool}
        activeBookId={activeBookId}
        onActivateBook={setActiveBookId}
      />

      {/* 3. Tabbed Curated Collection Matrix (Consolidates Discovery Streams Cleanly) */}
      {activeDiscovery && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-11">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#787268]">
                {activeDiscovery.kicker}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] mt-1">
                Curated Reading Matrix
              </h2>
            </div>
            <Link
              to={activeDiscovery.ctaTo}
              className="text-sm font-medium text-[#1F4E46] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{activeDiscovery.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="Curated showcase streams"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-5"
          >
            {discoveryTabs.map((tab) => {
              const isSelected = tab.id === activeDiscovery.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => setDiscoveryTab(tab.id)}
                  className={`relative min-h-[38px] px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'border-[#1F4E46] text-white'
                      : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:border-[#1A1917] hover:text-[#1A1917]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="home-discovery-tab-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[7px] bg-[#1F4E46] -z-0"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div
            key={activeDiscovery.id}
            className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7 shelf-panel-enter"
          >
            {activeDiscovery.books.map(({ book, reason }) => (
              <BookCard
                key={book.id}
                book={book}
                reason={reason}
                activeBookId={activeBookId}
                onActivate={setActiveBookId}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Interactive Walnut Spine Shelf Portal */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="rounded-2xl border border-[#3B2B1B] editorial-dark-stage text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#D7C39A]">
              Walnut Cabinet Browsing
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight">
              Pull Spines Straight From the Studio Bookshelf
            </h2>
            <p className="text-sm text-[#D6D3CB] leading-relaxed">
              Filter by 10th TG SSC, CBSE, NCERT, NEET, Telangana editions, or Indian novels—check book cover, title, and price at a glance before ordering Cash on Delivery.
            </p>
          </div>

          <Link
            to="/studio"
            className="min-h-[44px] px-6 py-3 rounded-xl bg-[#B48A3E] text-[#111916] hover:bg-[#C69C4E] transition-colors text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shadow-md self-start md:self-auto shrink-0"
          >
            <Layers className="w-4 h-4" />
            <span>Open Spine Shelf</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 5. Curated Collections, Disciplines & Authors + Reading Dispatches */}
      {(settings.showCollectionsSection || settings.showCategoriesSection || settings.showAuthorsSection) && (
        <section className="border-t border-[#E2DDD3] bg-[#EFECE5]/45 py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Collections Asymmetric Spread */}
            {settings.showCollectionsSection && data.collections.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
                      Thematic Reading
                    </p>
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
            )}

            {/* Browse by Discipline */}
            {settings.showCategoriesSection && data.categories.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
                      Browse by Discipline
                    </p>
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
            )}

            {/* Featured Authors */}
            {settings.showAuthorsSection && data.authors.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
                      Voices &amp; Thinkers
                    </p>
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
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. Editorial Brand Entity Overview, Reading Guides & GEO FAQs */}
      <section aria-labelledby="decent-brand-overview" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#1F4E46]">
              Official Book Discovery Destination
            </p>
            <h2 id="decent-brand-overview" className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1917] leading-tight">
              Why Readers Explore Books on Decent Book Store
            </h2>
            <p className="text-sm sm:text-base text-[#4A463F] leading-relaxed">
              {BRAND_IDENTITY.officialDescription} Browse curated shelves across literature, psychology, philosophy, 10th TG SSC, CBSE, NCERT, and NEET editions, inspect covers and prices calmly, and order via Cash on Delivery.
            </p>
            <div className="pt-2 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">
                Featured Reading Guides
              </p>
              <ul className="space-y-2 text-sm">
                {DISCOVERY_GUIDES.slice(0, 3).map((guide) => (
                  <li key={guide.slug}>
                    <Link
                      to={`/guides/${guide.slug}`}
                      className="text-[#1F4E46] font-medium hover:underline inline-flex items-center gap-1.5"
                    >
                      <span>{guide.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-3 text-xs font-semibold">
                <Link to="/guides" className="text-[#1A1917] underline decoration-[#CFC8BA] underline-offset-4 hover:text-[#1F4E46]">
                  All Reading Guides
                </Link>
                <Link to="/about" className="text-[#1A1917] underline decoration-[#CFC8BA] underline-offset-4 hover:text-[#1F4E46]">
                  About Decent Book Store
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-7 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#1A1917]">
              Frequently Asked Questions
            </h3>
            <div className="divide-y divide-[#EFECE5]">
              {BRAND_GEO_FAQS.map((item, idx) => (
                <details key={item.question} open={idx === 0} className="group py-3.5 first:pt-1 last:pb-1">
                  <summary className="cursor-pointer text-sm font-semibold text-[#1A1917] list-none flex items-center justify-between gap-3">
                    <span>{item.question}</span>
                    <span className="text-[#787268] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2 text-xs sm:text-sm text-[#4A463F] leading-relaxed">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter Dispatches */}
      {settings.showNewsletterSection && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-9">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 text-center shadow-sm">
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
