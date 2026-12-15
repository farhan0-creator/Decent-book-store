import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Info,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { Author, Book } from '../types';
import { BRAND_IDENTITY } from '../data/brandKnowledge';
import { apiFetch } from '../utils/api';
import { applySeo, buildBreadcrumbSchemaNode, resolveAbsoluteUrl } from '../utils/seo';
import { computeBuyingSummary } from '../utils/interactiveShowcase';
import { buildBookSpreadPages } from '../utils/studioLogic';
import { useAuth } from '../context/AuthContext';
import { useBag } from '../context/BagContext';
import { BookCard } from '../components/BookCard';
import { BookCover3DInspector } from '../components/BookCover3DInspector';
import { CodOrderModal } from '../components/CodOrderModal';

interface BookDetailPayload {
  book: Book;
  author: Author;
  sameAuthorBooks: Book[];
  relatedBooks: Book[];
}

export const BookDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const openedFromShelf = searchParams.get('opened') === '1';
  const { addToBag, isInBag, openDrawer } = useBag();
  const {
    user,
    isSaved,
    getSavedEntry,
    toggleSaveBook,
    recordRecentBook,
    readingLists,
    addBookToList,
  } = useAuth();

  const [data, setData] = useState<BookDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [listMenuOpen, setListMenuOpen] = useState(false);
  const [listFeedback, setListFeedback] = useState('');
  const [codModalOpen, setCodModalOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [spreadIndex, setSpreadIndex] = useState(0);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');
    setQuantity(1);
    setPreviewOpen(false);
    setSpreadIndex(0);

    apiFetch<BookDetailPayload>(`/api/books/${slug}`)
      .then((res) => {
        setData(res);
        setLoading(false);
        recordRecentBook(res.book);

        const origin = window.location.origin;
        const canonicalPath = `/books/${res.book.slug}`;
        const bookUrl = resolveAbsoluteUrl(origin, canonicalPath);
        const bookInStock =
          res.book.isInStock !== false && (res.book.stockCount === undefined || res.book.stockCount > 0);

        applySeo({
          title: `${res.book.title} by ${res.book.authorName}`,
          description: res.book.description,
          canonicalPath,
          ogType: 'book',
          ogImage: res.book.coverUrl,
          schema: [
            {
              '@type': ['Book', 'Product'],
              '@id': `${bookUrl}#book`,
              name: res.book.title,
              url: bookUrl,
              image: resolveAbsoluteUrl(origin, res.book.coverUrl || BRAND_IDENTITY.defaultOgImage),
              bookFormat: 'https://schema.org/Hardcover',
              author: {
                '@type': 'Person',
                name: res.book.authorName,
                url: resolveAbsoluteUrl(origin, `/authors/${res.book.authorSlug}`),
              },
              genre: res.book.categoryName,
              description: res.book.description,
              publisher: {
                '@type': 'Organization',
                name: res.book.publisher || BRAND_IDENTITY.name,
              },
              brand: { '@id': `${origin}/#organization` },
              offers: {
                '@type': 'Offer',
                priceCurrency: 'INR',
                price: res.book.priceInr || 399,
                availability: bookInStock
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
                itemCondition: 'https://schema.org/NewCondition',
                url: bookUrl,
                seller: { '@id': `${origin}/#organization` },
              },
            },
            buildBreadcrumbSchemaNode(origin, [
              { name: 'Home', path: '/' },
              { name: res.book.categoryName, path: `/categories/${res.book.categorySlug}` },
              { name: res.book.title, path: canonicalPath },
            ]),
          ],
        });
      })
      .catch((err) => {
        setError(err.message || 'Book not found.');
        setLoading(false);
      });
  }, [slug, recordRecentBook]);

  useEffect(() => {
    if (!loading && data && location.hash === '#buying-section' && window.innerWidth < 768) {
      const el = document.getElementById('buying-section');
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
    }
  }, [loading, data, location.hash]);

  const spreadPages = useMemo(() => {
    if (!data?.book) return [];
    return buildBookSpreadPages(data.book);
  }, [data?.book]);

  const buyingSummary = useMemo(
    () => computeBuyingSummary(data?.book?.priceInr || 399, quantity),
    [data?.book?.priceInr, quantity]
  );

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 aspect-[3/4] rounded-2xl bg-[#EFECE5] animate-pulse" />
          <div className="md:col-span-8 space-y-4">
            <div className="h-8 w-2/3 bg-[#EFECE5] rounded animate-pulse" />
            <div className="h-4 w-1/3 bg-[#EFECE5] rounded animate-pulse" />
            <div className="h-32 w-full bg-[#EFECE5] rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1917]">Book Not Found</h1>
        <p className="mt-3 text-sm text-[#4A463F]">{error}</p>
        <Link
          to="/discover"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Discover</span>
        </Link>
      </div>
    );
  }

  const { book, sameAuthorBooks, relatedBooks } = data;
  const inStock = book.isInStock !== false && (book.stockCount === undefined || book.stockCount > 0);
  const maxQty = Math.max(1, Math.min(10, book.stockCount ?? 10));
  const saved = isSaved(book.id);
  const savedEntry = getSavedEntry(book.id);
  const leftPage = spreadPages[spreadIndex * 2];
  const rightPage = spreadPages[spreadIndex * 2 + 1];
  const totalSpreads = Math.max(1, Math.ceil(spreadPages.length / 2));

  const handleAddToList = async (listId: number, listName: string) => {
    await addBookToList(listId, book.id);
    setListFeedback(`Added to "${listName}"`);
    setListMenuOpen(false);
    setTimeout(() => setListFeedback(''), 3000);
  };

  return (
    <div className={`max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 ${openedFromShelf ? 'book-arrival-spread' : ''}`}>
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#787268] mb-8 overflow-x-auto whitespace-nowrap">
        <Link to="/" className="hover:text-[#1A1917]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <Link to="/discover" className="hover:text-[#1A1917]">Discover</Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <Link to={`/categories/${book.categorySlug}`} className="hover:text-[#1A1917]">
          {book.categoryName}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[#1A1917] font-medium truncate">{book.title}</span>
      </nav>

      {/* Main Book Overview */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="md:col-span-5 lg:col-span-5 md:sticky md:top-24">
          <BookCover3DInspector book={book} />
        </div>

        <div className="md:col-span-7 lg:col-span-7">
          <div
            id="buying-section"
            className={`rounded-2xl transition-colors ${
              openedFromShelf
                ? 'bg-white border border-[#B48A3E]/55 p-5 sm:p-7 shadow-md'
                : 'bg-white border border-[#E2DDD3] p-5 sm:p-7 shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#787268] mb-2">
              <Link to={`/categories/${book.categorySlug}`} className="font-medium text-[#1F4E46] hover:underline">
                {book.categoryName}
              </Link>
              <span aria-hidden="true">·</span>
              <span>
                By{' '}
                <Link to={`/authors/${book.authorSlug}`} className="font-semibold text-[#1A1917] hover:text-[#1F4E46] underline decoration-[#CFC8BA] underline-offset-4">
                  {book.authorName}
                </Link>
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold text-[#1A1917] leading-tight">
              {book.title}
            </h1>

            {/* Highlighted Theme-Matched Price & Quantity Block */}
            <div className="mt-5 p-4 sm:p-5 rounded-xl bg-[#F8F6F1] border border-[#D8D0C1] flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <p className="font-mono text-3xl sm:text-4xl font-bold text-[#1F4E46] tabular-nums">
                    ₹{buyingSummary.subtotalInr}
                  </p>
                  {quantity > 1 && (
                    <span className="text-xs font-mono text-[#787268] tabular-nums">
                      ({quantity} × ₹{buyingSummary.unitPriceInr})
                    </span>
                  )}
                </div>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#4A463F] font-medium">
                  <Truck className="w-3.5 h-3.5 text-[#1F4E46] shrink-0" />
                  <span>{buyingSummary.dispatchLabel}</span>
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-[11px] uppercase tracking-wider text-[#787268] font-medium">
                  Qty
                </span>
                <div className="inline-flex items-center rounded-lg border border-[#CFC8BA] bg-white">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 inline-flex items-center justify-center text-[#1A1917] hover:bg-[#F8F6F1] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-9 text-center font-mono text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={!inStock || quantity >= maxQty}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="w-9 h-9 inline-flex items-center justify-center text-[#1A1917] hover:bg-[#F8F6F1] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Primary Purchase & Preview Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!inStock}
                onClick={() => setCodModalOpen(true)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] disabled:opacity-55 text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Banknote className="w-4 h-4" />
                <span>{inStock ? `Buy Now · ₹${buyingSummary.subtotalInr} (COD)` : 'Currently Out of Stock'}</span>
              </button>

              <button
                type="button"
                disabled={!inStock && !isInBag(book.id)}
                onClick={() => {
                  if (isInBag(book.id)) {
                    openDrawer();
                  } else {
                    addToBag(book, quantity);
                    openDrawer();
                  }
                }}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors border whitespace-nowrap cursor-pointer disabled:opacity-55 ${
                  isInBag(book.id)
                    ? 'bg-[#B48A3E]/15 border-[#B48A3E] text-[#1A1917]'
                    : 'bg-[#F8F6F1] border-[#CFC8BA] text-[#1A1917] hover:border-[#1F4E46]'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-[#1F4E46]" />
                <span>{isInBag(book.id) ? 'In Reading Bag' : `Add ${quantity > 1 ? `${quantity} ` : ''}to Bag`}</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewOpen((o) => !o)}
                aria-expanded={previewOpen}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors border whitespace-nowrap cursor-pointer ${
                  previewOpen
                    ? 'bg-[#1F4E46]/10 border-[#1F4E46] text-[#1F4E46]'
                    : 'bg-white border-[#CFC8BA] text-[#1A1917] hover:border-[#1F4E46]'
                }`}
              >
                <BookOpen className="w-4 h-4 text-[#B48A3E]" />
                <span>{previewOpen ? 'Hide First Pages' : 'Read First Pages'}</span>
              </button>
            </div>

            {/* Secondary Library Actions */}
            <div className="mt-3 pt-3 border-t border-[#EFECE5] flex flex-wrap items-center gap-2 relative">
              <button
                type="button"
                onClick={() => toggleSaveBook(book, 'saved')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border whitespace-nowrap cursor-pointer ${
                  saved
                    ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46]'
                    : 'bg-white border-[#E2DDD3] text-[#4A463F] hover:text-[#1A1917] hover:border-[#1A1917]'
                }`}
              >
                {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                <span>{saved ? 'Saved in Library' : 'Save Book'}</span>
              </button>

              {!saved && (
                <button
                  type="button"
                  onClick={() => toggleSaveBook(book, 'interested')}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium text-[#4A463F] hover:text-[#1A1917] hover:border-[#1A1917] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Interested in Reading
                </button>
              )}

              {user && readingLists.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setListMenuOpen((o) => !o)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium text-[#4A463F] hover:text-[#1A1917] hover:border-[#1A1917] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Add to List</span>
                  </button>
                  {listMenuOpen && (
                    <div className="absolute left-0 mt-2 w-56 bg-white border border-[#E2DDD3] rounded-xl shadow-lg p-1.5 z-20">
                      {readingLists.map((list) => (
                        <button
                          key={list.id}
                          type="button"
                          onClick={() => handleAddToList(list.id, list.name)}
                          className="w-full text-left px-3 py-2 text-sm text-[#1A1917] hover:bg-[#F8F6F1] rounded-lg"
                        >
                          {list.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {savedEntry?.status === 'interested' && (
                <span className="text-xs text-[#1F4E46] font-medium">Marked as Interested</span>
              )}
              {listFeedback && <span className="text-xs text-[#1F4E46] font-medium">{listFeedback}</span>}
            </div>

            {/* Inline Two-Page Sample Spread Reader */}
            {previewOpen && spreadPages.length > 0 && (
              <div className="mt-6 rounded-2xl border border-[#D8D0C1] bg-[#FAF7F0] p-5 sm:p-6 space-y-5 shelf-panel-enter">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2DDD3]">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B48A3E]" />
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1F4E46]">
                      Edition Excerpt · Spread {spreadIndex + 1} / {totalSpreads}
                    </span>
                  </div>
                  <Link
                    to="/studio"
                    className="text-xs font-medium text-[#1F4E46] hover:underline"
                  >
                    Browse Spine Shelf →
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                  {[leftPage, rightPage].map(
                    (page, idx) =>
                      page && (
                        <article
                          key={page.pageNumber}
                          className={`space-y-2.5 ${
                            idx === 0 ? 'md:border-r md:border-[#E2DDD3] md:pr-6' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#787268]">
                            <span>{page.heading}</span>
                            <span className="font-mono">p. {page.pageNumber}</span>
                          </div>
                          <p className="font-serif text-[15px] leading-relaxed text-[#1A1917]">
                            {page.body}
                          </p>
                          <p className="text-[11px] text-[#787268] pt-2 border-t border-[#EFECE5]">
                            {page.footnote}
                          </p>
                        </article>
                      )
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E2DDD3]">
                  <button
                    type="button"
                    disabled={spreadIndex === 0}
                    onClick={() => setSpreadIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#CFC8BA] bg-white text-xs font-semibold text-[#1A1917] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={spreadIndex >= totalSpreads - 1}
                    onClick={() => setSpreadIndex((i) => Math.min(totalSpreads - 1, i + 1))}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#1F4E46] text-white text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Turn Page</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Description & Overview */}
          <div className="mt-8 pt-8 border-t border-[#E2DDD3] space-y-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Synopsis</h2>
              <p className="mt-2.5 text-base text-[#4A463F] leading-relaxed max-w-2xl">
                {book.description}
              </p>
            </div>

            {book.overview && (
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Book Overview</h2>
                <p className="mt-2.5 text-base text-[#4A463F] leading-relaxed max-w-2xl">
                  {book.overview}
                </p>
              </div>
            )}

            {book.whyExplore && (
              <div className="bg-[#EFECE5]/60 border border-[#E2DDD3] rounded-2xl p-5">
                <h2 className="font-serif text-lg font-semibold text-[#1A1917]">Why Explore This Book?</h2>
                <p className="mt-2 text-sm text-[#4A463F] leading-relaxed">{book.whyExplore}</p>
              </div>
            )}

            {/* Topics & Themes (clean unboxed metadata) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E2DDD3]">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#787268]">Main Topics</h3>
                <p className="mt-2 text-sm text-[#1A1917] font-medium">
                  {book.topics.length > 0 ? book.topics.join(' · ') : 'General'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#787268]">Key Themes</h3>
                <p className="mt-2 text-sm text-[#1A1917] font-medium">
                  {book.themes.length > 0 ? book.themes.join(' · ') : 'Ideas & Discovery'}
                </p>
              </div>
            </div>

            {/* Publication Provenance */}
            <div className="pt-4 border-t border-[#E2DDD3] flex items-start gap-2.5 text-xs text-[#787268]">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1F4E46]" aria-hidden="true" />
              <div>
                <span className="font-semibold text-[#4A463F]">
                  {book.isVerifiedPub ? 'Verified Publication Record: ' : 'Catalog Provenance: '}
                </span>
                <span>
                  {book.publicationInfo || 'Editorial discovery catalog entry.'}
                  {book.publisher ? ` · Publisher: ${book.publisher}` : ''}
                </span>
                <span className="mx-1.5">·</span>
                <Link to="/shipping-and-cod-policy" className="text-[#1F4E46] font-medium hover:underline">
                  Cash on Delivery &amp; Return Policy
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Other Books by Same Author */}
      {sameAuthorBooks.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917] mb-6">
            More by {book.authorName}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {sameAuthorBooks.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      )}

      {/* Related Books */}
      {relatedBooks.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917] mb-6">
            Related in {book.categoryName}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {relatedBooks.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      )}

      <CodOrderModal
        book={book}
        open={codModalOpen}
        onClose={() => setCodModalOpen(false)}
        initialQuantity={quantity}
      />
    </div>
  );
};
