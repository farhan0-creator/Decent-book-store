import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass } from 'lucide-react';
import { DISCOVERY_GUIDES } from '../data/brandKnowledge';
import { applySeo, buildBreadcrumbSchemaNode } from '../utils/seo';
import { ProtectedImage } from '../components/ProtectedImage';

export const GuidesPage: React.FC = () => {
  useEffect(() => {
    const origin = window.location.origin;
    applySeo({
      title: 'Book Discovery Guides & Study Lists — Decent Book Store',
      description:
        'Explore editorial reading guides, 10th TG SSC and NCERT study strategies, Indian literature introductions, and library curation tips from Decent Book Store.',
      canonicalPath: '/guides',
      schema: [
        {
          '@type': 'CollectionPage',
          name: 'Book Discovery Guides — Decent Book Store',
          description:
            'Reading and study guides connecting students and curious readers with Decent Book Store categories, authors, and collections.',
          url: `${origin}/guides`,
        },
        buildBreadcrumbSchemaNode(origin, [
          { name: 'Home', path: '/' },
          { name: 'Reading Guides', path: '/guides' },
        ]),
      ],
    });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <header className="mb-10 pb-8 border-b border-[#E2DDD3] flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#1F4E46]">
            Editorial Guides
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1">
            Book Discovery &amp; Study Guides
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#4A463F] max-w-2xl leading-relaxed">
            Practical reading guides and subject roadmaps from Decent Book Store—helping students and curious readers navigate TG SSC, CBSE, NCERT, NEET, Indian periodicals, and literary shelves.
          </p>
        </div>

        <Link
          to="/discover"
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start md:self-auto whitespace-nowrap"
        >
          <Compass className="w-4 h-4" />
          <span>Explore Full Catalog</span>
        </Link>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
        {DISCOVERY_GUIDES.map((guide) => (
          <article
            key={guide.slug}
            className="group bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden hover:shadow-md hover:border-[#B48A3E]/60 transition-all flex flex-col"
          >
            <Link to={`/guides/${guide.slug}`} className="aspect-[16/9] bg-[#EFECE5] overflow-hidden block relative">
              <ProtectedImage
                src={guide.coverImage}
                alt={guide.title}
                fallbackTitle={guide.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1917]/40 via-transparent to-transparent pointer-events-none" />
            </Link>

            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-xs text-[#787268]">
                  <span className="font-semibold uppercase tracking-wider text-[#1F4E46]">
                    {guide.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{guide.readingTime}</span>
                </div>
                <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1A1917] group-hover:text-[#1F4E46] transition-colors leading-snug">
                  <Link to={`/guides/${guide.slug}`}>{guide.title}</Link>
                </h2>
                <p className="mt-2.5 text-sm text-[#4A463F] leading-relaxed">
                  {guide.summary}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/guides/${guide.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E46] hover:underline"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Read Full Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <div className="flex flex-wrap gap-2">
                  {guide.relatedCategories.slice(0, 2).map((cat) => (
                    <Link
                      key={cat.to}
                      to={cat.to}
                      className="text-[11px] font-medium text-[#787268] hover:text-[#1A1917] underline decoration-[#E2DDD3] underline-offset-4"
                    >
                      {cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
