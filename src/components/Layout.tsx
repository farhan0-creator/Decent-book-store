import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Compass,
  Grid2x2,
  Home,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { Author, Book, Category } from '../types';
import { useAuth } from '../context/AuthContext';
import { useBag } from '../context/BagContext';
import { apiFetch, trackAnalyticsEvent } from '../utils/api';
import { instantSearchCatalog } from '../utils/discovery';
import {
  computeNextScrollTarget,
  DEFAULT_SMOOTH_SCROLL_CONFIG,
  stepSmoothScroll,
} from '../utils/smoothScroll';
import { ProtectedImage } from './ProtectedImage';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, savedEntries } = useAuth();
  const { totalCount, subtotalInr, openDrawer } = useBag();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [catalogBooks, setCatalogBooks] = useState<Book[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<Category[]>([]);
  const [catalogAuthors, setCatalogAuthors] = useState<Author[]>([]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(0)';
    }
    trackAnalyticsEvent({
      eventType: 'page_view',
      path: location.pathname,
    });
  }, [location.pathname]);

  useEffect(() => {
    let progressRafId = 0;
    const updateProgress = () => {
      progressRafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      const ratio = total <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / total));
      bar.style.transform = `scaleX(${ratio})`;
    };

    const scheduleProgress = () => {
      if (progressRafId !== 0) return;
      progressRafId = window.requestAnimationFrame(updateProgress);
    };

    // Smooth, gentle damped wheel scrolling
    let wheelRafId = 0;
    let currentY = window.scrollY;
    let targetY = window.scrollY;

    const canScrollNested = (startEl: EventTarget | null, deltaY: number): boolean => {
      let el = startEl instanceof HTMLElement ? startEl : null;
      while (el && el !== document.body && el !== document.documentElement) {
        if (el.getAttribute('role') === 'dialog') {
          return true;
        }
        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
          if (deltaY < 0 && el.scrollTop > 0) return true;
          if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const tickWheel = () => {
      const { nextY, done } = stepSmoothScroll(
        currentY,
        targetY,
        DEFAULT_SMOOTH_SCROLL_CONFIG.damping,
        DEFAULT_SMOOTH_SCROLL_CONFIG.stopThreshold
      );
      currentY = nextY;
      window.scrollTo(0, currentY);
      updateProgress();

      if (done) {
        wheelRafId = 0;
        return;
      }
      wheelRafId = window.requestAnimationFrame(tickWheel);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.deltaY === 0) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (canScrollNested(e.target, e.deltaY)) return;

      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) return;

      e.preventDefault();
      if (wheelRafId === 0) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      targetY = computeNextScrollTarget(
        targetY,
        e.deltaY,
        e.deltaMode,
        window.innerHeight,
        maxScroll,
        DEFAULT_SMOOTH_SCROLL_CONFIG.speedMultiplier
      );

      if (wheelRafId === 0) {
        wheelRafId = window.requestAnimationFrame(tickWheel);
      }
    };

    const onNativeScroll = () => {
      if (wheelRafId === 0 || Math.abs(window.scrollY - currentY) > 2.5) {
        if (wheelRafId !== 0) {
          window.cancelAnimationFrame(wheelRafId);
          wheelRafId = 0;
        }
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      scheduleProgress();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      if (progressRafId !== 0) window.cancelAnimationFrame(progressRafId);
      if (wheelRafId !== 0) window.cancelAnimationFrame(wheelRafId);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen || catalogLoaded) return;
    let active = true;
    Promise.all([
      apiFetch<{ books: Book[] }>('/api/books?sort=popular'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<{ authors: Author[] }>('/api/authors'),
    ])
      .then(([booksRes, catsRes, authorsRes]) => {
        if (!active) return;
        setCatalogBooks(booksRes.books || []);
        setCatalogCategories(catsRes.categories || []);
        setCatalogAuthors(authorsRes.authors || []);
        setCatalogLoaded(true);
      })
      .catch(() => {
        if (active) setCatalogLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [searchOpen, catalogLoaded]);

  const instantResults = useMemo(
    () =>
      instantSearchCatalog({
        books: catalogBooks,
        categories: catalogCategories,
        authors: catalogAuthors,
        query: searchQuery,
        limitBooks: 5,
        limitCategories: 4,
        limitAuthors: 3,
      }),
    [catalogBooks, catalogCategories, catalogAuthors, searchQuery]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    if (q) {
      trackAnalyticsEvent({
        eventType: 'search',
        path: '/discover',
        searchTerm: q,
      });
      navigate(`/discover?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/discover');
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#1A1917] border-[#1F4E46]'
        : 'text-[#4A463F] border-transparent hover:text-[#1A1917]'
    }`;

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[48px] text-[11px] font-medium transition-colors ${
      isActive ? 'text-[#1F4E46]' : 'text-[#787268] hover:text-[#1A1917]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F1] text-[#1A1917] pb-16 md:pb-0">
      {/* Sticky Header: 3-Zone Top Bar Contract on Desktop, Compact Top Bar on Mobile */}
      <header className="sticky top-0 z-40 bg-[#F8F6F1]/95 backdrop-blur-md border-b border-[#E2DDD3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <Link
            to="/"
            className="font-serif text-lg md:text-xl font-semibold tracking-tight text-[#1A1917] whitespace-nowrap shrink-0"
          >
            Decent Book Store
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            <NavLink to="/discover" className={navLinkClass}>
              Discover
            </NavLink>
            <NavLink to="/categories" className={navLinkClass}>
              Categories
            </NavLink>
            <NavLink to="/studio" className={navLinkClass}>
              Studio
            </NavLink>
            <NavLink to="/collections" className={navLinkClass}>
              Collections
            </NavLink>
            <NavLink to="/library" className={navLinkClass}>
              My Library
            </NavLink>
          </nav>

          {/* Zone 3: Search & Account primary actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open book search"
              className="min-h-[40px] min-w-[40px] px-2.5 lg:px-3 py-2 rounded-lg border border-[#E2DDD3] bg-white text-[#4A463F] hover:text-[#1A1917] hover:border-[#CFC8BA] transition-colors inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-[#F8F6F1] border border-[#E2DDD3] rounded text-[#787268]">
                ⌘K
              </kbd>
            </button>

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                aria-label="Open Admin Dashboard"
                className="hidden sm:inline-flex min-h-[40px] px-3 py-2 rounded-lg border border-[#1F4E46]/30 bg-[#1F4E46]/10 text-[#1F4E46] hover:bg-[#1F4E46]/15 transition-colors items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin</span>
              </Link>
            )}

            <Link
              to="/account"
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1F4E46] text-white hover:bg-[#173B35] transition-colors inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              <span>{user ? user.fullName.split(' ')[0] : 'Account'}</span>
            </Link>
          </div>
        </div>
        {/* Subtle Editorial Reading Progress Hairline */}
        <div className="h-[2px] w-full bg-transparent overflow-hidden pointer-events-none">
          <div
            ref={progressBarRef}
            className="h-full bg-[#1F4E46] origin-left"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </header>

      {/* Live Instant Search Command Palette */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search books, authors, and categories"
          className="fixed inset-0 z-50 bg-[#1A1917]/50 backdrop-blur-sm modal-backdrop-in flex items-start justify-center pt-12 sm:pt-20 px-4 overflow-y-auto"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-[#E2DDD3] rounded-2xl shadow-2xl overflow-hidden modal-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 p-4 border-b border-[#E2DDD3] bg-[#F8F6F1]/70">
              <Search className="w-4 h-4 text-[#787268] shrink-0" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 10th TG SSC, NCERT, NEET, Indian novels, or authors..."
                className="flex-1 bg-transparent text-sm text-[#1A1917] placeholder:text-[#787268] focus:outline-none min-h-[38px]"
              />
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-lg bg-[#1F4E46] text-white text-xs font-semibold hover:bg-[#173B35] transition-colors whitespace-nowrap"
              >
                Full Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#787268] hover:text-[#1A1917] hover:bg-[#EFECE5]"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Jump Chips */}
            <div className="px-4 py-2.5 border-b border-[#EFECE5] flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
              <span className="text-[#787268] shrink-0">Popular:</span>
              {['SSC', 'NCERT', 'NEET', 'Telangana', 'Indian Novels', 'Psychology'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setSearchQuery(term)}
                  className="px-2.5 py-1 rounded-md bg-[#F8F6F1] border border-[#E2DDD3] text-[#4A463F] hover:border-[#1F4E46] hover:text-[#1F4E46] transition-colors shrink-0 whitespace-nowrap"
                >
                  {term}
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
              {/* Books Section */}
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787268] mb-2">
                  {searchQuery.trim() ? 'Matching Books' : 'Featured Books'}
                </p>
                {instantResults.books.length === 0 ? (
                  <p className="text-xs text-[#787268] py-2">
                    No direct title match. Press Enter or click Full Search to explore all topics.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {instantResults.books.map((book) => (
                      <Link
                        key={book.id}
                        to={`/books/${book.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-[#F8F6F1] transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-12 rounded bg-[#EFECE5] overflow-hidden shrink-0 border border-[#E2DDD3]">
                            <ProtectedImage
                              src={book.coverUrl}
                              alt={book.title}
                              fallbackTitle={book.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif text-sm font-semibold text-[#1A1917] group-hover:text-[#1F4E46] truncate">
                              {book.title}
                            </p>
                            <p className="text-xs text-[#787268] truncate">
                              {book.authorName} · {book.categoryName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono font-semibold text-[#1F4E46] tabular-nums">
                            ₹{book.priceInr || 399}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#787268] group-hover:text-[#1F4E46]" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Categories & Authors Row */}
              {(instantResults.categories.length > 0 || instantResults.authors.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EFECE5]">
                  {instantResults.categories.length > 0 && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787268] mb-2">
                        Categories
                      </p>
                      <div className="space-y-1">
                        {instantResults.categories.map((cat) => (
                          <Link
                            key={cat.slug}
                            to={`/categories/${cat.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#1A1917] hover:bg-[#F8F6F1] hover:text-[#1F4E46]"
                          >
                            <span className="font-medium truncate">{cat.name}</span>
                            <span className="text-[#787268] tabular-nums">{cat.bookCount ?? ''}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {instantResults.authors.length > 0 && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-[#787268] mb-2">
                        Authors
                      </p>
                      <div className="space-y-1">
                        {instantResults.authors.map((author) => (
                          <Link
                            key={author.slug}
                            to={`/authors/${author.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#1A1917] hover:bg-[#F8F6F1] hover:text-[#1F4E46]"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#787268] shrink-0" />
                            <span className="font-medium truncate">{author.name}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#E2DDD3] bg-[#EFECE5]/60 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <Link to="/" className="font-serif text-lg font-semibold text-[#1A1917]">
                Decent Book Store
              </Link>
              <p className="mt-3 text-sm text-[#4A463F] leading-relaxed">
                Decent Book Store is an online book discovery destination where readers can explore books, discover authors, browse curated collections and find reading inspiration.
              </p>
              <p className="mt-3 text-xs text-[#4A463F] leading-relaxed">
                17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023.
              </p>
              <p className="mt-1 text-xs font-semibold text-[#1F4E46]">
                <a href="tel:+918688251268" className="hover:underline">+91 8688251268</a>
              </p>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">
                Explore
              </h3>
              <ul className="space-y-2 text-sm text-[#4A463F]">
                <li><Link to="/discover" className="hover:text-[#1A1917]">Discover Books</Link></li>
                <li><Link to="/categories" className="hover:text-[#1A1917]">Categories</Link></li>
                <li><Link to="/studio" className="hover:text-[#1A1917]">Interactive Spine Shelf</Link></li>
                <li><Link to="/authors" className="hover:text-[#1A1917]">Authors</Link></li>
                <li><Link to="/collections" className="hover:text-[#1A1917]">Curated Collections</Link></li>
                <li><Link to="/guides" className="hover:text-[#1A1917]">Reading Guides</Link></li>
                <li><Link to="/recommendations" className="hover:text-[#1A1917]">Recommendations</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">
                Support &amp; Trust
              </h3>
              <ul className="space-y-2 text-sm text-[#4A463F]">
                <li><Link to="/about" className="hover:text-[#1A1917]">About Decent Book Store</Link></li>
                <li><Link to="/contact" className="hover:text-[#1A1917]">Contact &amp; FAQ</Link></li>
                <li><Link to="/shipping-and-cod-policy" className="hover:text-[#1A1917]">Shipping &amp; COD Policy</Link></li>
                <li><Link to="/privacy-policy" className="hover:text-[#1A1917]">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-[#1A1917]">Terms &amp; Conditions</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">
                Reader Tools
              </h3>
              <ul className="space-y-2 text-sm text-[#4A463F]">
                <li><Link to="/library" className="hover:text-[#1A1917]">My Library</Link></li>
                <li><Link to="/account" className="hover:text-[#1A1917]">Reader Account</Link></li>
                <li><Link to="/admin/login" className="hover:text-[#1A1917]">Admin Control Center</Link></li>
                <li><a href="/sitemap.xml" className="hover:text-[#1A1917]">XML Sitemap</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#E2DDD3] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#787268]">
            <span>© {new Date().getFullYear()} Decent Book Store. Book discovery &amp; curation platform.</span>
            <span>Cash on Delivery (COD) ordering available · Hyderabad, Telangana</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (5 compact thumb-zone destinations) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2DDD3] h-14 px-2 grid grid-cols-5 items-center"
      >
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="w-5 h-5 mb-0.5" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/discover" className={mobileTabClass}>
          <Compass className="w-5 h-5 mb-0.5" />
          <span>Discover</span>
        </NavLink>
        <NavLink to="/categories" className={mobileTabClass}>
          <Grid2x2 className="w-5 h-5 mb-0.5" />
          <span>Categories</span>
        </NavLink>
        <NavLink to="/studio" className={mobileTabClass}>
          <Sparkles className="w-5 h-5 mb-0.5" />
          <span>Studio</span>
        </NavLink>
        <NavLink to="/library" className={mobileTabClass}>
          <div className="relative">
            <Bookmark className="w-5 h-5 mb-0.5" />
            {savedEntries.length > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#1F4E46] text-white text-[9px] flex items-center justify-center tabular-nums">
                {savedEntries.length}
              </span>
            )}
          </div>
          <span>Library</span>
        </NavLink>
      </nav>

      {/* Floating Reading Bag Quick Drawer Trigger (shown on catalog pages when items added) */}
      {totalCount > 0 && location.pathname !== '/studio' && (
        <button
          type="button"
          onClick={openDrawer}
          aria-label={`Open Reading Bag with ${totalCount} items totaling ₹${subtotalInr}`}
          className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-40 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F4E46] text-white shadow-xl border border-[#2C6B60] hover:bg-[#173B35] transition-transform hover:-translate-y-0.5 inline-flex items-center gap-2.5 text-xs font-semibold"
        >
          <ShoppingBag className="w-4 h-4 text-[#E5C687]" />
          <span>Bag ({totalCount})</span>
          <span className="font-mono text-[#F4E6C3] tabular-nums">₹{subtotalInr}</span>
        </button>
      )}
    </div>
  );
};
