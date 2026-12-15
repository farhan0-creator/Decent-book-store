import React, { useState } from 'react';
import { Edit3, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { Author, Book, Category, Collection } from '../../types';
import { apiFetch } from '../../utils/api';

interface AdminCatalogManagerProps {
  section: 'books' | 'authors' | 'categories' | 'collections';
  books: Book[];
  authors: Author[];
  categories: Category[];
  collections: Collection[];
  onRefresh: () => Promise<void>;
}

export const AdminCatalogManager: React.FC<AdminCatalogManagerProps> = ({
  section,
  books,
  authors,
  categories,
  collections,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Book form state
  const [editingBookId, setEditingBookId] = useState<number | null>(null);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthorId, setBookAuthorId] = useState<number>(authors[0]?.id || 1);
  const [bookCategoryId, setBookCategoryId] = useState<number>(categories[0]?.id || 1);
  const [bookDesc, setBookDesc] = useState('');
  const [bookOverview, setBookOverview] = useState('');
  const [bookWhy, setBookWhy] = useState('');
  const [bookCover, setBookCover] = useState('/src/assets/images/cover_silent_cartography_1795701647868.jpg');
  const [bookTopics, setBookTopics] = useState('');
  const [bookThemes, setBookThemes] = useState('');
  const [bookPubInfo, setBookPubInfo] = useState('');
  const [bookPublisher, setBookPublisher] = useState('');
  const [bookVerified, setBookVerified] = useState(false);
  const [bookFeatured, setBookFeatured] = useState(false);
  const [bookTrending, setBookTrending] = useState(false);
  const [bookPublished, setBookPublished] = useState(true);
  const [bookPriceInr, setBookPriceInr] = useState(399);
  const [bookStockCount, setBookStockCount] = useState(25);
  const [bookIsInStock, setBookIsInStock] = useState(true);

  // Author form state
  const [editingAuthorId, setEditingAuthorId] = useState<number | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [authorBio, setAuthorBio] = useState('');
  const [authorPortrait, setAuthorPortrait] = useState('');
  const [authorExpertise, setAuthorExpertise] = useState('');

  // Category form state
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('/src/assets/images/collection_curated_shelf_1795701651848.jpg');

  // Collection form state
  const [editingColId, setEditingColId] = useState<number | null>(null);
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colCover, setColCover] = useState('/src/assets/images/collection_curated_shelf_1795701651848.jpg');
  const [colFeatured, setColFeatured] = useState(true);
  const [colPublished, setColPublished] = useState(true);
  const [colBookIds, setColBookIds] = useState<number[]>([]);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onUploaded: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: String(reader.result) }),
        });
        onUploaded(res.url);
        setStatusMsg('Image uploaded successfully.');
      } catch (err: any) {
        setErrorMsg(err.message || 'Image upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const resetBookForm = () => {
    setEditingBookId(null);
    setBookTitle('');
    setBookAuthorId(authors[0]?.id || 1);
    setBookCategoryId(categories[0]?.id || 1);
    setBookDesc('');
    setBookOverview('');
    setBookWhy('');
    setBookCover('/src/assets/images/cover_silent_cartography_1795701647868.jpg');
    setBookTopics('');
    setBookThemes('');
    setBookPubInfo('');
    setBookPublisher('');
    setBookVerified(false);
    setBookFeatured(false);
    setBookTrending(false);
    setBookPublished(true);
    setBookPriceInr(399);
    setBookStockCount(25);
    setBookIsInStock(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const payload = {
      title: bookTitle,
      authorId: bookAuthorId,
      categoryId: bookCategoryId,
      description: bookDesc,
      overview: bookOverview,
      whyExplore: bookWhy,
      coverUrl: bookCover,
      topics: bookTopics.split(',').map((s) => s.trim()).filter(Boolean),
      themes: bookThemes.split(',').map((s) => s.trim()).filter(Boolean),
      publicationInfo: bookPubInfo,
      publisher: bookPublisher,
      isVerifiedPub: bookVerified,
      isFeatured: bookFeatured,
      isTrending: bookTrending,
      isPublished: bookPublished,
      priceInr: Number(bookPriceInr || 399),
      stockCount: Math.max(0, Math.floor(Number(bookStockCount || 0))),
      isInStock: bookIsInStock && Number(bookStockCount || 0) > 0,
    };
    try {
      if (editingBookId) {
        await apiFetch(`/api/admin/books/${editingBookId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setStatusMsg('Book updated in catalog.');
      } else {
        await apiFetch('/api/admin/books', { method: 'POST', body: JSON.stringify(payload) });
        setStatusMsg('New book added to catalog.');
      }
      resetBookForm();
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save book.');
    }
  };

  const startEditBook = (b: Book) => {
    setEditingBookId(b.id);
    setBookTitle(b.title);
    setBookAuthorId(b.authorId);
    setBookCategoryId(b.categoryId);
    setBookDesc(b.description);
    setBookOverview(b.overview);
    setBookWhy(b.whyExplore);
    setBookCover(b.coverUrl);
    setBookTopics(b.topics.join(', '));
    setBookThemes(b.themes.join(', '));
    setBookPubInfo(b.publicationInfo);
    setBookPublisher(b.publisher);
    setBookVerified(b.isVerifiedPub);
    setBookFeatured(b.isFeatured);
    setBookTrending(b.isTrending);
    setBookPublished(b.isPublished);
    setBookPriceInr(b.priceInr || 399);
    setBookStockCount(b.stockCount ?? 25);
    setBookIsInStock(b.isInStock ?? true);
  };

  const handleDeleteBook = async (id: number) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiFetch(`/api/admin/books/${id}`, { method: 'DELETE' });
      setStatusMsg('Book removed from catalog.');
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to delete book.');
    }
  };

  if (section === 'books') {
    const filtered = books.filter(
      (b) =>
        b.title.toLowerCase().includes(search.toLowerCase()) ||
        b.authorName.toLowerCase().includes(search.toLowerCase())
    );

    return (
      <div className="space-y-6">
        {statusMsg && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{statusMsg}</div>}
        {errorMsg && <div className="p-3 rounded-xl bg-[#FEF2F2] text-xs font-medium text-[#B91C1C]">{errorMsg}</div>}

        <form onSubmit={handleSaveBook} className="bg-white border border-[#E2DDD3] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#1A1917]">
              {editingBookId ? 'Edit Book Record' : 'Add New Book'}
            </h2>
            {editingBookId && (
              <button type="button" onClick={resetBookForm} className="text-xs text-[#787268] hover:text-[#1A1917]">
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="adm-book-title" className="block text-xs font-medium text-[#4A463F] mb-1">Book Title</label>
              <input
                id="adm-book-title"
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-author" className="block text-xs font-medium text-[#4A463F] mb-1">Author</label>
              <select
                id="adm-book-author"
                value={bookAuthorId}
                onChange={(e) => setBookAuthorId(Number(e.target.value))}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              >
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="adm-book-cat" className="block text-xs font-medium text-[#4A463F] mb-1">Category</label>
              <select
                id="adm-book-cat"
                value={bookCategoryId}
                onChange={(e) => setBookCategoryId(Number(e.target.value))}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="adm-book-desc" className="block text-xs font-medium text-[#4A463F] mb-1">Description</label>
              <textarea
                id="adm-book-desc"
                rows={2}
                value={bookDesc}
                onChange={(e) => setBookDesc(e.target.value)}
                required
                className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-overview" className="block text-xs font-medium text-[#4A463F] mb-1">Book Overview</label>
              <textarea
                id="adm-book-overview"
                rows={2}
                value={bookOverview}
                onChange={(e) => setBookOverview(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="adm-book-topics" className="block text-xs font-medium text-[#4A463F] mb-1">Topics (comma-separated)</label>
              <input
                id="adm-book-topics"
                type="text"
                value={bookTopics}
                onChange={(e) => setBookTopics(e.target.value)}
                placeholder="Attention, Memory"
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-themes" className="block text-xs font-medium text-[#4A463F] mb-1">Themes (comma-separated)</label>
              <input
                id="adm-book-themes"
                type="text"
                value={bookThemes}
                onChange={(e) => setBookThemes(e.target.value)}
                placeholder="Clarity, Curiosity"
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-cover" className="block text-xs font-medium text-[#4A463F] mb-1">Cover Image URL or Upload</label>
              <div className="flex gap-2">
                <input
                  id="adm-book-cover"
                  type="text"
                  value={bookCover}
                  onChange={(e) => setBookCover(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
                />
                <label className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-white hover:bg-[#F8F6F1] text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => handleImageUpload(e, setBookCover)} />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="adm-book-why" className="block text-xs font-medium text-[#4A463F] mb-1">Why Explore This Book?</label>
              <input
                id="adm-book-why"
                type="text"
                value={bookWhy}
                onChange={(e) => setBookWhy(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-pubinfo" className="block text-xs font-medium text-[#4A463F] mb-1">Publication Information</label>
              <input
                id="adm-book-pubinfo"
                type="text"
                value={bookPubInfo}
                onChange={(e) => setBookPubInfo(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-book-publisher" className="block text-xs font-medium text-[#4A463F] mb-1">Publisher</label>
              <input
                id="adm-book-publisher"
                type="text"
                value={bookPublisher}
                onChange={(e) => setBookPublisher(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
            <div>
              <label htmlFor="adm-book-price" className="block text-xs font-medium text-[#4A463F] mb-1">COD Price (INR ₹)</label>
              <input
                id="adm-book-price"
                type="number"
                min={49}
                step={1}
                value={bookPriceInr}
                onChange={(e) => setBookPriceInr(Number(e.target.value))}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="adm-book-stock" className="block text-xs font-medium text-[#4A463F] mb-1">Stock Count</label>
              <input
                id="adm-book-stock"
                type="number"
                min={0}
                step={1}
                value={bookStockCount}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setBookStockCount(val);
                  setBookIsInStock(val > 0);
                }}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-medium text-[#4A463F]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bookFeatured} onChange={(e) => setBookFeatured(e.target.checked)} />
              <span>Featured on Homepage</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bookTrending} onChange={(e) => setBookTrending(e.target.checked)} />
              <span>Trending Discovery</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bookVerified} onChange={(e) => setBookVerified(e.target.checked)} />
              <span>Verified Publication Record</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bookPublished} onChange={(e) => setBookPublished(e.target.checked)} />
              <span>Published / Visible</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={bookIsInStock} onChange={(e) => setBookIsInStock(e.target.checked)} />
              <span>In Stock</span>
            </label>
          </div>

          <button type="submit" className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>{editingBookId ? 'Update Book' : 'Add Book to Catalog'}</span>
          </button>
        </form>

        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h3 className="font-serif text-lg font-semibold">Catalog Books ({filtered.length})</h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#787268] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter books..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] text-[#787268]">
                  <th className="py-2.5 pr-4 font-semibold">Title</th>
                  <th className="py-2.5 pr-4 font-semibold">Author</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">COD Price</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Stock</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Views</th>
                  <th className="py-2.5 pr-4 font-semibold">Visibility</th>
                  <th className="py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F8F6F1]/70">
                    <td className="py-3 pr-4 font-medium text-[#1A1917]">{b.title}</td>
                    <td className="py-3 pr-4 text-[#4A463F]">{b.authorName}</td>
                    <td className="py-3 pr-4 text-[#4A463F]">{b.categoryName}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#1F4E46]">₹{b.priceInr || 399}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      <span className={b.isInStock === false || (b.stockCount ?? 25) <= 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#4A463F]'}>
                        {b.isInStock === false || (b.stockCount ?? 25) <= 0 ? '0 (Out)' : b.stockCount ?? 25}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.viewCount}</td>
                    <td className="py-3 pr-4 text-[#4A463F]">
                      {b.isPublished ? 'Published' : 'Hidden'}
                      {b.isFeatured ? ' · Featured' : ''}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEditBook(b)}
                        aria-label={`Edit ${b.title}`}
                        className="p-1.5 text-[#4A463F] hover:text-[#1F4E46]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBook(b.id)}
                        aria-label={`Delete ${b.title}`}
                        className="p-1.5 text-[#787268] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'authors') {
    const saveAuthor = async (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMsg('');
      setStatusMsg('');
      const payload = {
        name: authorName,
        biography: authorBio,
        portraitUrl: authorPortrait,
        expertise: authorExpertise.split(',').map((s) => s.trim()).filter(Boolean),
      };
      try {
        if (editingAuthorId) {
          await apiFetch(`/api/admin/authors/${editingAuthorId}`, { method: 'PUT', body: JSON.stringify(payload) });
          setStatusMsg('Author updated.');
        } else {
          await apiFetch('/api/admin/authors', { method: 'POST', body: JSON.stringify(payload) });
          setStatusMsg('Author added.');
        }
        setEditingAuthorId(null);
        setAuthorName('');
        setAuthorBio('');
        setAuthorPortrait('');
        setAuthorExpertise('');
        await onRefresh();
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to save author.');
      }
    };

    return (
      <div className="space-y-6">
        {statusMsg && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{statusMsg}</div>}
        {errorMsg && <div className="p-3 rounded-xl bg-[#FEF2F2] text-xs font-medium text-[#B91C1C]">{errorMsg}</div>}

        <form onSubmit={saveAuthor} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold">{editingAuthorId ? 'Edit Author' : 'Add Author'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Author full name"
              required
              className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
            />
            <input
              type="text"
              value={authorExpertise}
              onChange={(e) => setAuthorExpertise(e.target.value)}
              placeholder="Areas of expertise (comma-separated)"
              className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
            />
          </div>
          <textarea
            rows={2}
            value={authorBio}
            onChange={(e) => setAuthorBio(e.target.value)}
            placeholder="Biography"
            className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={authorPortrait}
              onChange={(e) => setAuthorPortrait(e.target.value)}
              placeholder="Portrait URL (optional)"
              className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
            />
            <label className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Portrait</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => handleImageUpload(e, setAuthorPortrait)} />
            </label>
            <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold">
              {editingAuthorId ? 'Update Author' : 'Add Author'}
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD3] text-[#787268]">
                <th className="py-2 pr-4 font-semibold">Name</th>
                <th className="py-2 pr-4 font-semibold">Expertise</th>
                <th className="py-2 pr-4 font-semibold text-right">Books</th>
                <th className="py-2 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {authors.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 pr-4 font-medium">{a.name}</td>
                  <td className="py-3 pr-4 text-[#4A463F]">{a.expertise.join(' · ')}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">{a.bookCount ?? 0}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAuthorId(a.id);
                        setAuthorName(a.name);
                        setAuthorBio(a.biography);
                        setAuthorPortrait(a.portraitUrl);
                        setAuthorExpertise(a.expertise.join(', '));
                      }}
                      className="p-1.5 text-[#4A463F] hover:text-[#1F4E46]"
                      aria-label={`Edit ${a.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/api/admin/authors/${a.id}`, { method: 'DELETE' });
                          await onRefresh();
                        } catch (err: any) {
                          setErrorMsg(err.message);
                        }
                      }}
                      className="p-1.5 text-[#787268] hover:text-[#B91C1C]"
                      aria-label={`Delete ${a.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'categories') {
    const saveCat = async (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMsg('');
      const payload = { name: catName, description: catDesc, imageUrl: catImage };
      try {
        if (editingCatId) {
          await apiFetch(`/api/admin/categories/${editingCatId}`, { method: 'PUT', body: JSON.stringify(payload) });
        } else {
          await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
        }
        setEditingCatId(null);
        setCatName('');
        setCatDesc('');
        setStatusMsg('Category saved.');
        await onRefresh();
      } catch (err: any) {
        setErrorMsg(err.message);
      }
    };

    return (
      <div className="space-y-6">
        {statusMsg && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{statusMsg}</div>}
        {errorMsg && <div className="p-3 rounded-xl bg-[#FEF2F2] text-xs font-medium text-[#B91C1C]">{errorMsg}</div>}
        <form onSubmit={saveCat} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold">{editingCatId ? 'Edit Category' : 'Add Category'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              required
              className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={catImage}
                onChange={(e) => setCatImage(e.target.value)}
                placeholder="Category image URL"
                className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
              />
              <label className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => handleImageUpload(e, setCatImage)} />
              </label>
            </div>
          </div>
          <textarea
            rows={2}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Category description"
            className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
          />
          <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold">
            {editingCatId ? 'Update Category' : 'Add Category'}
          </button>
        </form>

        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD3] text-[#787268]">
                <th className="py-2 pr-4 font-semibold">Category</th>
                <th className="py-2 pr-4 font-semibold">Description</th>
                <th className="py-2 pr-4 font-semibold text-right">Books</th>
                <th className="py-2 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {categories.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-medium">{c.name}</td>
                  <td className="py-3 pr-4 text-[#4A463F] max-w-md truncate">{c.description}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">{c.bookCount ?? 0}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(c.id);
                        setCatName(c.name);
                        setCatDesc(c.description);
                        setCatImage(c.imageUrl);
                      }}
                      className="p-1.5 text-[#4A463F] hover:text-[#1F4E46]"
                      aria-label={`Edit ${c.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg('');
                        setStatusMsg('');
                        try {
                          await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                          setStatusMsg('Category deleted.');
                          await onRefresh();
                        } catch (err: any) {
                          setErrorMsg(err.message || 'Unable to delete category.');
                        }
                      }}
                      className="p-1.5 text-[#787268] hover:text-[#B91C1C]"
                      aria-label={`Delete ${c.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Collections section
  const saveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const payload = {
      name: colName,
      description: colDesc,
      coverUrl: colCover,
      isFeatured: colFeatured,
      isPublished: colPublished,
      bookIds: colBookIds,
    };
    try {
      if (editingColId) {
        await apiFetch(`/api/admin/collections/${editingColId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/admin/collections', { method: 'POST', body: JSON.stringify(payload) });
      }
      setEditingColId(null);
      setColName('');
      setColDesc('');
      setColBookIds([]);
      setStatusMsg('Collection saved.');
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {statusMsg && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{statusMsg}</div>}
      {errorMsg && <div className="p-3 rounded-xl bg-[#FEF2F2] text-xs font-medium text-[#B91C1C]">{errorMsg}</div>}
      <form onSubmit={saveCollection} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold">{editingColId ? 'Edit Collection' : 'Create Curated Collection'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            value={colName}
            onChange={(e) => setColName(e.target.value)}
            placeholder="Collection title"
            required
            className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={colCover}
              onChange={(e) => setColCover(e.target.value)}
              placeholder="Artwork URL"
              className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
            />
            <label className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => handleImageUpload(e, setColCover)} />
            </label>
          </div>
        </div>
        <textarea
          rows={2}
          value={colDesc}
          onChange={(e) => setColDesc(e.target.value)}
          placeholder="Collection description"
          className="w-full p-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
        />
        <div>
          <p className="text-xs font-medium text-[#4A463F] mb-2">Included Books</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-3 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]">
            {books.map((b) => {
              const checked = colBookIds.includes(b.id);
              return (
                <label key={b.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setColBookIds((prev) =>
                        checked ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                      )
                    }
                  />
                  <span className="truncate">{b.title}</span>
                </label>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={colFeatured} onChange={(e) => setColFeatured(e.target.checked)} />
            <span>Feature on Homepage</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={colPublished} onChange={(e) => setColPublished(e.target.checked)} />
            <span>Published</span>
          </label>
        </div>
        <button type="submit" className="min-h-[40px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold">
          {editingColId ? 'Update Collection' : 'Save Collection'}
        </button>
      </form>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] text-[#787268]">
              <th className="py-2 pr-4 font-semibold">Collection</th>
              <th className="py-2 pr-4 font-semibold text-right">Books</th>
              <th className="py-2 pr-4 font-semibold">Status</th>
              <th className="py-2 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {collections.map((col) => (
              <tr key={col.id}>
                <td className="py-3 pr-4 font-medium">{col.name}</td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums">{col.bookCount ?? col.books?.length ?? 0}</td>
                <td className="py-3 pr-4">{col.isPublished ? 'Published' : 'Draft'}</td>
                <td className="py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingColId(col.id);
                      setColName(col.name);
                      setColDesc(col.description);
                      setColCover(col.coverUrl);
                      setColFeatured(col.isFeatured);
                      setColPublished(col.isPublished);
                      setColBookIds((col.books || []).map((b) => b.id));
                    }}
                    className="p-1.5 text-[#4A463F] hover:text-[#1F4E46]"
                    aria-label={`Edit ${col.name}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      setStatusMsg('');
                      try {
                        await apiFetch(`/api/admin/collections/${col.id}`, { method: 'DELETE' });
                        setStatusMsg('Collection deleted.');
                        await onRefresh();
                      } catch (err: any) {
                        setErrorMsg(err.message || 'Unable to delete collection.');
                      }
                    }}
                    className="p-1.5 text-[#787268] hover:text-[#B91C1C]"
                    aria-label={`Delete ${col.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
