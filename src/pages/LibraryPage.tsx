import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, FolderPlus, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { applySeo } from '../utils/seo';
import { BookCard } from '../components/BookCard';

export const LibraryPage: React.FC = () => {
  const {
    user,
    savedEntries,
    readingLists,
    recentBooks,
    toggleSaveBook,
    updateSavedNote,
    createReadingList,
    removeBookFromList,
    deleteReadingList,
  } = useAuth();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [creatingList, setCreatingList] = useState(false);
  const [listError, setListError] = useState('');
  const [editingNotes, setEditingNotes] = useState<Record<number, string>>({});
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    applySeo({
      title: 'My Library — Saved Books & Reading Lists',
      description: 'Organize saved books, mark titles you are interested in reading, and build custom reading lists.',
      canonicalPath: '/library',
      noindex: true,
    });
  }, []);

  const savedCategories = useMemo(() => {
    const map = new Map<string, string>();
    savedEntries.forEach((e) => {
      if (e.book) map.set(e.book.categorySlug, e.book.categoryName);
    });
    return Array.from(map.entries());
  }, [savedEntries]);

  const filteredSaved = useMemo(() => {
    if (categoryFilter === 'all') return savedEntries;
    return savedEntries.filter((e) => e.book?.categorySlug === categoryFilter);
  }, [savedEntries, categoryFilter]);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    setListError('');
    if (newListName.trim().length < 2) {
      setListError('Please enter a reading list name of at least 2 characters.');
      return;
    }
    setCreatingList(true);
    try {
      await createReadingList(newListName.trim(), newListDesc.trim());
      setNewListName('');
      setNewListDesc('');
    } catch (err: any) {
      setListError(err.message || 'Could not create reading list.');
    } finally {
      setCreatingList(false);
    }
  };

  const handleSaveNote = async (bookId: number, status: 'saved' | 'interested') => {
    const note = editingNotes[bookId] ?? '';
    await updateSavedNote(bookId, status, note);
    setSavedNotice('Personal note updated.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
            Personal Collection Manager
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            My Library
          </h1>
          <p className="mt-2 text-sm text-[#4A463F]">
            {user
              ? `Synchronized with your account (${user.email}).`
              : 'Browsing as a guest — saved books are kept in your browser. Sign in to sync across devices and add notes.'}
          </p>
        </div>

        {!user && (
          <Link
            to="/account"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap self-start sm:self-auto"
          >
            Sign In to Sync Library
          </Link>
        )}
      </div>

      {/* Saved Books */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">
            Saved Books ({filteredSaved.length})
          </h2>

          {savedCategories.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="library-cat-filter" className="text-xs text-[#787268]">Category:</label>
              <select
                id="library-cat-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium"
              >
                <option value="all">All Saved</option>
                {savedCategories.map(([slug, name]) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {savedNotice && <p className="mb-4 text-xs text-[#1F4E46] font-medium">{savedNotice}</p>}

        {filteredSaved.length === 0 ? (
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
            <Bookmark className="w-6 h-6 text-[#1F4E46] mx-auto mb-3 opacity-70" />
            <h3 className="font-serif text-lg font-semibold text-[#1A1917]">Your shelf is waiting</h3>
            <p className="mt-1.5 text-sm text-[#4A463F]">
              Save any book from Discover or Book Details to organize your personal reading collection.
            </p>
            <Link
              to="/discover"
              className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-medium"
            >
              Discover Books
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredSaved.map((entry) => {
              if (!entry.book) return null;
              const book = entry.book;
              const noteVal = editingNotes[book.id] !== undefined ? editingNotes[book.id] : entry.note;
              return (
                <div key={book.id} className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#787268]">
                        {book.categoryName} · {entry.status === 'interested' ? 'Interested in Reading' : 'Saved'}
                      </p>
                      <Link
                        to={`/books/${book.slug}`}
                        className="font-serif text-lg font-semibold text-[#1A1917] hover:text-[#1F4E46]"
                      >
                        {book.title}
                      </Link>
                      <p className="text-xs text-[#4A463F] mt-0.5">{book.authorName}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateSavedNote(
                            book.id,
                            entry.status === 'interested' ? 'saved' : 'interested',
                            noteVal
                          )
                        }
                        className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E2DDD3] text-xs font-medium text-[#4A463F] hover:text-[#1A1917]"
                      >
                        {entry.status === 'interested' ? 'Mark Saved' : 'Mark Interested'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveBook(book)}
                        aria-label={`Remove ${book.title} from saved books`}
                        className="min-w-[36px] min-h-[36px] rounded-lg border border-[#E2DDD3] text-[#787268] hover:text-[#B91C1C] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {user && (
                    <div className="pt-3 border-t border-[#EFECE5] flex gap-2">
                      <label htmlFor={`note-${book.id}`} className="sr-only">
                        Personal note for {book.title}
                      </label>
                      <input
                        id={`note-${book.id}`}
                        type="text"
                        value={noteVal}
                        onChange={(e) =>
                          setEditingNotes((prev) => ({ ...prev, [book.id]: e.target.value }))
                        }
                        placeholder="Add a personal reading note..."
                        className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs text-[#1A1917]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNote(book.id, entry.status)}
                        className="min-h-[38px] px-3 rounded-lg bg-[#1F4E46] text-white text-xs font-medium"
                      >
                        Save Note
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom Reading Lists */}
      <section className="pt-8 border-t border-[#E2DDD3]">
        <div className="flex items-center gap-2 mb-4">
          <FolderPlus className="w-5 h-5 text-[#1F4E46]" />
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">Custom Reading Lists</h2>
        </div>

        {!user ? (
          <div className="bg-[#EFECE5]/60 border border-[#E2DDD3] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#4A463F]">
              Create a free reader account to organize custom reading lists and synchronize your library across devices.
            </p>
            <Link
              to="/account"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
            >
              Sign In or Register
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <form onSubmit={handleCreateList} className="bg-white border border-[#E2DDD3] rounded-2xl p-5 flex flex-col md:flex-row gap-3">
              <label htmlFor="new-list-name" className="sr-only">Reading list name</label>
              <input
                id="new-list-name"
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New reading list name (e.g. Autumn Philosophy)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
              <label htmlFor="new-list-desc" className="sr-only">Description</label>
              <input
                id="new-list-desc"
                type="text"
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
              <button
                type="submit"
                disabled={creatingList}
                className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Create List</span>
              </button>
            </form>
            {listError && <p className="text-xs text-[#B91C1C]">{listError}</p>}

            {readingLists.length === 0 ? (
              <p className="text-sm text-[#787268]">
                No custom reading lists yet. Create one above, then add books from any Book Details page.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {readingLists.map((list) => (
                  <div key={list.id} className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif text-xl font-semibold text-[#1A1917]">{list.name}</h3>
                        {list.description && (
                          <p className="text-xs text-[#4A463F] mt-1">{list.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteReadingList(list.id)}
                        aria-label={`Delete reading list ${list.name}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-[#787268] hover:text-[#B91C1C] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#EFECE5] space-y-2">
                      {list.books.length === 0 ? (
                        <p className="text-xs text-[#787268]">No books added to this list yet.</p>
                      ) : (
                        list.books.map((b) => (
                          <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
                            <Link to={`/books/${b.slug}`} className="text-[#1A1917] hover:text-[#1F4E46] font-medium truncate">
                              {b.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeBookFromList(list.id, b.id)}
                              className="text-xs text-[#787268] hover:text-[#B91C1C] shrink-0"
                            >
                              Remove
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Recently Explored Books */}
      {recentBooks.length > 0 && (
        <section className="pt-8 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917] mb-6">
            Recently Explored
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
            {recentBooks.slice(0, 4).map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
