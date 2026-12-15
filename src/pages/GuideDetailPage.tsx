import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react';
import { DISCOVERY_GUIDES } from '../data/brandKnowledge';
import { applySeo, buildBreadcrumbSchemaNode, resolveAbsoluteUrl } from '../utils/seo';
import { ProtectedImage } from '../components/ProtectedImage';

export const GuideDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const guide = DISCOVERY_GUIDES.find((g) => g.slug === slug);

  useEffect(() => {
    const origin = window.location.origin;
    if (!guide) {
      applySeo({
        title: 'Guide Not Found — Decent Book Store',
        description: 'The requested reading guide could not be found on Decent Book Store.',
        canonicalPath: '/guides',
        noindex: true,
      });
      return;
    }

    const canonicalPath = `/guides/${guide.slug}`;
    applySeo({
      title: guide.title,
      description: guide.summary,
      canonicalPath,
      ogType: 'article',
      ogImage: guide.coverImage,
      schema: [
        {
          '@type': 'Article',
          headline: guide.title,
          description: guide.summary,
          datePublished: guide.publishedDate,
          image: resolveAbsoluteUrl(origin, guide.coverImage),
          author: { '@id': `${origin}/#organization` },
          publisher: { '@id': `${origin}/#organization` },
          mainEntityOfPage: resolveAbsoluteUrl(origin, canonicalPath),
        },
        buildBreadcrumbSchemaNode(origin, [
          { name: 'Home', path: '/' },
          { name: 'Reading Guides', path: '/guides' },
          { name: guide.title, path: canonicalPath },
        ]),
      ],
    });
  }, [guide]);

  if (!guide) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1917]">Guide Not Found</h1>
        <p className="mt-3 text-sm text-[#4A463F]">
          This discovery guide could not be found. Browse our full editorial reading guides below.
        </p>
        <Link
          to="/guides"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Reading Guides</span>
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#787268] mb-8 overflow-x-auto whitespace-nowrap">
        <Link to="/" className="hover:text-[#1A1917]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <Link to="/guides" className="hover:text-[#1A1917]">Reading Guides</Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[#1A1917] font-medium truncate">{guide.title}</span>
      </nav>

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1F4E46]">
          {guide.categoryLabel} · {guide.readingTime}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1A1917] mt-2 leading-tight">
          {guide.title}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-[#4A463F] leading-relaxed">
          {guide.subtitle}
        </p>
      </header>

      <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-[#E2DDD3] bg-[#EFECE5] mb-10">
        <ProtectedImage
          src={guide.coverImage}
          alt={guide.title}
          fallbackTitle={guide.title}
          eager
          className="w-full h-full object-cover"
        />
      </div>

      <div className="space-y-8 text-base text-[#4A463F] leading-relaxed">
        {guide.sections.map((section) => (
          <section key={section.heading} className="pt-6 border-t border-[#E2DDD3]">
            <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">
              {section.heading}
            </h2>
            <p className="mt-3">{section.body}</p>
            {section.links && section.links.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {section.links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg border border-[#CFC8BA] bg-white text-xs font-semibold text-[#1F4E46] hover:border-[#1F4E46] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      <footer className="mt-12 pt-8 border-t border-[#E2DDD3] bg-white border rounded-2xl p-6">
        <h2 className="font-serif text-xl font-semibold text-[#1A1917]">
          Explore Related Shelves on Decent Book Store
        </h2>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {guide.relatedCategories.map((cat) => (
            <Link
              key={cat.to}
              to={cat.to}
              className="px-3.5 py-2 rounded-lg bg-[#F8F6F1] border border-[#E2DDD3] text-xs font-medium text-[#1A1917] hover:border-[#1F4E46] hover:text-[#1F4E46] transition-colors"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </footer>
    </article>
  );
};
