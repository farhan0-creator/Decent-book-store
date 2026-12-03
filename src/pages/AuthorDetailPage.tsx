import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Author, Book } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { BookCard } from '../components/BookCard';
import { ProtectedImage } from '../components/ProtectedImage';

export const AuthorDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [author, setAuthor] = useState<Author | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [relatedAuthors, setRelatedAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<{ author: Author; books: Book[]; relatedAuthors: Author[] }>(`/api/authors/${slug}`)
      .then((res) => {
        setAuthor(res.author);
        setBooks(res.books);
        setRelatedAuthors(res.relatedAuthors);
        setLoading(false);
        applySeo({
          title: `${res.author.name} — Author Profile`,
          description: res.author.biography,
          canonicalPath: `/authors/${res.author.slug}`,
          schema: {
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: res.author.name,
            description: res.author.biography,
          },
        });
      })
      .catch((err) => {
        setError(err.message || 'Author not found.');
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-32 bg-[#EFECE5] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !author) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold">Author Not Found</h1>
        <p className="mt-2 text-sm text-[#4A463F]">{error}</p>
        <Link to="/authors" className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm">
          <ArrowLeft className="w-4 h-4" /> All Authors
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#787268] mb-8">
        <Link to="/" className="hover:text-[#1A1917]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/authors" className="hover:text-[#1A1917]">Authors</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#1A1917] font-medium">{author.name}</span>
      </nav>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-10 mb-12 flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
        <div className="w-24 h-24 rounded-full bg-[#EFECE5] border border-[#E2DDD3] overflow-hidden shrink-0 flex items-center justify-center font-serif text-3xl font-semibold text-[#1F4E46]">
          {author.portraitUrl ? (
            <ProtectedImage src={author.portraitUrl} alt={author.name} className="w-full h-full object-cover" />
          ) : (
            <span>{author.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
          )}
        </div>
        <div className="flex-1">
          <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">
            {author.verifiedBio ? 'Verified Author Biography' : 'Sample Editorial Profile'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            {author.name}
          </h1>
          {author.expertise.length > 0 && (
            <p className="mt-2 text-xs font-medium text-[#1F4E46]">
              Areas of focus: {author.expertise.join(' · ')}
            </p>
          )}
          <p className="mt-4 text-base text-[#4A463F] leading-relaxed max-w-2xl">
            {author.biography}
          </p>
        </div>
      </div>

      <section className="mb-14">
        <h2 className="font-serif text-2xl font-semibold text-[#1A1917] mb-6">
          Notable Books by {author.name}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-7">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      {relatedAuthors.length > 0 && (
        <section className="pt-10 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-xl font-semibold text-[#1A1917] mb-5">Related Authors</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedAuthors.map((ra) => (
              <Link
                key={ra.id}
                to={`/authors/${ra.slug}`}
                className="p-4 bg-white border border-[#E2DDD3] rounded-xl hover:border-[#1F4E46]/50 transition-colors"
              >
                <h3 className="font-serif text-base font-semibold text-[#1A1917]">{ra.name}</h3>
                <p className="text-xs text-[#787268] mt-1 truncate">{ra.expertise.join(' · ')}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
