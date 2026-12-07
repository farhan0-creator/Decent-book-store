import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Bookmark, Check, ChevronRight, FolderPlus, Info, ShoppingBag } from 'lucide-react';
import type { Author, Book } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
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

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');

    apiFetch<BookDetailPayload>(`/api/books/${slug}`)
      .then((res) => {
        setData(res);
        setLoading(false);
        recordRecentBook(res.book);

        applySeo({
          title: `${res.book.title} by ${res.book.authorName}`,
          description: res.book.description,
          canonicalPath: `/books/${res.book.slug}`,
          ogType: 'book',
          schema: [
            {
              '@context': 'https://schema.org',
              '@type': 'Book',
              name: res.book.title,
              author: {
                '@type': 'Person',
                name: res.book.authorName,
              },
              genre: res.book.categoryName,
              description: res.book.description,
              publisher: res.book.publisher || undefined,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
                { '@type': 'ListItem', position: 2, name: 'Discover', item: `${window.location.origin}/discover` },
                { '@type': 'ListItem', position: 3, name: res.book.title, item: window.location.href },
              ],
            },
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
  const saved = isSaved(book.id);
  const savedEntry = getSavedEntry(book.id);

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
        <div className="md:col-span-4 lg:col-span-4">
          <BookCover3DInspector book={book} />
        </div>

        <div className="md:col-span-8 lg:col-span-8">
          <div
            id="buying-section"
            className={`rounded-2xl transition-colors ${
              openedFromShelf
                ? 'bg-white border border-[#B48A3E]/50 p-5 sm:p-6 shadow-md'
                : 'bg-white border border-[#E2DDD3] p-5 sm:p-6 shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#787268] mb-2">
              <Link to={`/categories/${book.categorySlug}`} className="font-medium text-[#1F4E46] hover:underline">
                {book.categoryName}
              </Link>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{book.viewCount} explorations</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#1F4E46] font-medium">COD Dispatch Ready</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1A1917] leading-tight">
              {book.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
              <p className="text-base text-[#4A463F]">
                By{' '}
                <Link to={`/authors/${book.authorSlug}`} className="font-semibold text-[#1A1917] hover:text-[#1F4E46] underline decoration-[#CFC8BA] underline-offset-4">
                  {book.authorName}
                </Link>
              </p>
              <p className="font-mono text-2xl font-bold text-[#1F4E46] tabular-nums">
                ₹{book.priceInr || 399}
              </p>
            </div>

            {/* Buying Section Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 relative">
              <button
                type="button"
                onClick={() => setCodModalOpen(true)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Banknote className="w-4 h-4" />
                <span>Buy Now · ₹{book.priceInr || 399} (COD)</span>
              </button>

              <button
                type="button"
                onClick={() => (isInBag(book.id) ? openDrawer() : addToBag(book))}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors border whitespace-nowrap cursor-pointer ${
                  isInBag(book.id)
                    ? 'bg-[#B48A3E]/15 border-[#B48A3E] text-[#1A1917]'
                    : 'bg-[#F8F6F1] border-[#CFC8BA] text-[#1A1917] hover:border-[#1F4E46]'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-[#1F4E46]" />
                <span>{isInBag(book.id) ? 'In Reading Bag' : 'Add to Reading Bag'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleSaveBook(book, 'saved')}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors border whitespace-nowrap ${
                  saved
                    ? 'bg-[#1F4E46]/10 border-[#1F4E46]/30 text-[#1F4E46]'
                    : 'bg-white border-[#CFC8BA] text-[#1A1917] hover:border-[#1A1917]'
                }`}
              >
                {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                <span>{saved ? 'Saved in Library' : 'Save Book'}</span>
              </button>

            {!saved && (
              <button
                type="button"
                onClick={() => toggleSaveBook(book, 'interested')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#CFC8BA] bg-white text-sm font-medium text-[#1A1917] hover:border-[#1A1917] transition-colors"
              >
                Interested in Reading
              </button>
            )}

            {user && readingLists.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setListMenuOpen((o) => !o)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#CFC8BA] bg-white text-sm font-medium text-[#1A1917] hover:border-[#1A1917] inline-flex items-center gap-2"
                >
                  <FolderPlus className="w-4 h-4" />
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

      <CodOrderModal book={book} open={codModalOpen} onClose={() => setCodModalOpen(false)} />
    </div>
  );
};
