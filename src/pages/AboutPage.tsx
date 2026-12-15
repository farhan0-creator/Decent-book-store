import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BRAND_GEO_FAQS, BRAND_IDENTITY } from '../data/brandKnowledge';
import { applySeo, buildBreadcrumbSchemaNode } from '../utils/seo';

export const AboutPage: React.FC = () => {
  useEffect(() => {
    const origin = window.location.origin;
    applySeo({
      title: 'About Decent Book Store — Our Approach to Book Discovery',
      description: BRAND_IDENTITY.officialDescription,
      canonicalPath: '/about',
      schema: [
        {
          '@type': 'FAQPage',
          mainEntity: BRAND_GEO_FAQS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
        buildBreadcrumbSchemaNode(origin, [
          { name: 'Home', path: '/' },
          { name: 'About', path: '/about' },
        ]),
      ],
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <p className="text-xs font-medium uppercase tracking-widest text-[#787268]">About the Platform</p>
      <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1A1917] mt-2 leading-tight">
        Discover Books Worth Knowing, Explore Ideas Worth Remembering.
      </h1>

      <div className="mt-10 space-y-8 text-base text-[#4A463F] leading-relaxed">
        <section className="pt-6 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">What Decent Book Store Is</h2>
          <p className="mt-3">
            Decent Book Store is an online book discovery destination designed like a calm, thoughtfully curated library rather than a crowded marketplace. We focus on helping visitors explore books across disciplines, learn about authors, examine central themes, and organize personal reading lists.
          </p>
        </section>

        <section className="pt-6 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">Why This Platform Exists</h2>
          <p className="mt-3">
            Finding an absorbing book often gets buried beneath urgency banners, algorithmic noise, and endless checkout prompts. Decent Book Store removes commercial clutter so the book cover, its ideas, and its author remain at the center of your attention.
          </p>
        </section>

        <section className="pt-6 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">Our Approach &amp; Transparency</h2>
          <p className="mt-3">
            We present book overviews, topics, and thematic collections clearly without inventing star ratings, awards, or unverified publication claims. Our recommendation engine matches books transparently using real subject and category metadata rather than opaque hype.
          </p>
        </section>

        <section className="pt-6 border-t border-[#E2DDD3] grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
            <h3 className="font-serif text-xl font-semibold text-[#1A1917]">Mission</h3>
            <p className="mt-2 text-sm text-[#4A463F]">
              To make thoughtful book discovery intuitive, welcoming, and rewarding on both mobile and desktop devices.
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
            <h3 className="font-serif text-xl font-semibold text-[#1A1917]">Vision</h3>
            <p className="mt-2 text-sm text-[#4A463F]">
              A quiet, trustworthy digital catalog where curious readers continually uncover enduring books and authors.
            </p>
          </div>
        </section>
        <section className="pt-6 border-t border-[#E2DDD3]">
          <h2 className="font-serif text-2xl font-semibold text-[#1A1917]">Common Questions About Decent Book Store</h2>
          <div className="mt-4 space-y-4">
            {BRAND_GEO_FAQS.map((item) => (
              <div key={item.question} className="bg-white border border-[#E2DDD3] rounded-xl p-4 sm:p-5">
                <h3 className="font-serif text-lg font-semibold text-[#1A1917]">{item.question}</h3>
                <p className="mt-1.5 text-sm text-[#4A463F] leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-12 pt-8 border-t border-[#E2DDD3] flex flex-wrap gap-3">
        <Link
          to="/discover"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <span>Explore the Catalog</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to="/guides"
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] text-sm font-medium inline-flex items-center"
        >
          Reading Guides
        </Link>
        <Link
          to="/shipping-and-cod-policy"
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] text-sm font-medium inline-flex items-center"
        >
          Shipping &amp; COD Policy
        </Link>
        <Link
          to="/contact"
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] text-sm font-medium inline-flex items-center"
        >
          Contact Us
        </Link>
      </div>
    </div>
  );
};
