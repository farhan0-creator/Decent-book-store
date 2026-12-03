import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Collection } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { BookCard } from '../components/BookCard';

export const CollectionDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [collection, setCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ collection: Collection }>(`/api/collections/${slug}`)
      .then((res) => {
        setCollection(res.collection);
        setLoading(false);
        applySeo({
          title: `${res.collection.name} — Curated Collection`,
          description: res.collection.description,
          canonicalPath: `/collections/${res.collection.slug}`,
          schema: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: res.collection.name,
            description: res.collection.description,
          },
        });
      })
      .catch((err) => {
        setError(err.message || 'Collection not found.');
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-32 bg-[#EFECE5] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !collection) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold">Collection Not Found</h1>
        <p className="mt-2 text-sm text-[#4A463F]">{error}</p>
        <Link to="/collections" className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm">
          <ArrowLeft className="w-4 h-4" /> All Collections
        </Link>
      </div>
    );
  }

  const books = collection.books || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#787268] mb-6">
        <Link to="/" className="hover:text-[#1A1917]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/collections" className="hover:text-[#1A1917]">Collections</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#1A1917] font-medium">{collection.name}</span>
      </nav>

      <div className="mb-10 pb-8 border-b border-[#E2DDD3]">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268] tabular-nums">
          Curated Shelf · {books.length} {books.length === 1 ? 'Book' : 'Books'}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          {collection.name}
        </h1>
        <p className="mt-3 text-base text-[#4A463F] max-w-2xl leading-relaxed">
          {collection.description}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-7">
        {books.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </div>
  );
};
