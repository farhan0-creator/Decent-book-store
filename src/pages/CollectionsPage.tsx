import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Collection } from '../types';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { ProtectedImage } from '../components/ProtectedImage';

export const CollectionsPage: React.FC = () => {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applySeo({
      title: 'Curated Collections — Thematic Reading Lists',
      description: 'Explore thematic book collections assembled around human behavior, perspectives, systems, and storytelling.',
      canonicalPath: '/collections',
    });

    apiFetch<{ collections: Collection[] }>('/api/collections')
      .then((res) => {
        setCollections(res.collections);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-10">
        <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">Thematic Curation</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
          Curated Collections
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A463F] max-w-2xl">
          Editorial shelves organized around enduring questions, perspectives, and reading moods.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-[#EFECE5] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {collections.map((col) => (
            <Link
              key={col.id}
              to={`/collections/${col.slug}`}
              className="group bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden hover:shadow-md transition-all grid grid-cols-1 sm:grid-cols-5"
            >
              <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#EFECE5] overflow-hidden">
                <ProtectedImage
                  src={col.coverUrl}
                  alt={col.name}
                  fallbackTitle={col.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="sm:col-span-3 p-6 flex flex-col justify-between">
                <div>
                  <span className="text-xs text-[#787268] tabular-nums">
                    {col.bookCount ?? col.books?.length ?? 0} books
                  </span>
                  <h2 className="font-serif text-2xl font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors mt-1">
                    {col.name}
                  </h2>
                  <p className="mt-2 text-sm text-[#4A463F] leading-relaxed">
                    {col.description}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E46]">
                  Explore Collection <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
