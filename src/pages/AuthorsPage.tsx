import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Author } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { ProtectedImage } from '../components/ProtectedImage';

export const AuthorsPage: React.FC = () => {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applySeo({
      title: 'Authors — Writers & Thinkers',
      description: 'Discover authors across literature, science, psychology, philosophy, and business.',
      canonicalPath: '/authors',
    });

    apiFetch<{ authors: Author[] }>('/api/authors')
      .then((res) => {
        setAuthors(res.authors);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-10">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Writers &amp; Scholars</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          Authors
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
          Explore author profiles, areas of focus, and notable books in our catalog.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {authors.map((author) => (
            <Link
              key={author.id}
              to={`/authors/${author.slug}`}
              className="group bg-white border border-[#E2DDD3] rounded-2xl p-6 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-[#EFECE5] border border-[#E2DDD3] overflow-hidden shrink-0 flex items-center justify-center font-serif text-xl font-semibold text-[#1F4E46]">
                    {author.portraitUrl ? (
                      <ProtectedImage src={author.portraitUrl} alt={author.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>{author.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
                    )}
                  </div>
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors">
                      {author.name}
                    </h2>
                    <p className="text-xs text-[#787268] mt-0.5 tabular-nums">
                      {author.bookCount ?? 0} {author.bookCount === 1 ? 'book' : 'books'}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-[#4A463F] line-clamp-3 leading-relaxed">
                  {author.biography}
                </p>
                {author.expertise.length > 0 && (
                  <p className="mt-3 text-xs text-[#787268] truncate">
                    {author.expertise.join(' · ')}
                  </p>
                )}
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E46]">
                View Profile <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
