import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_IDENTITY } from '../data/brandKnowledge';
import { applySeo, buildBreadcrumbSchemaNode } from '../utils/seo';

export type PolicyKind = 'privacy' | 'terms' | 'shipping-cod';

interface PolicyConfig {
  path: string;
  eyebrow: string;
  title: string;
  seoTitle: string;
  description: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
}

const POLICY_MAP: Record<PolicyKind, PolicyConfig> = {
  privacy: {
    path: '/privacy-policy',
    eyebrow: 'Trust & Data Protection',
    title: 'Privacy Policy',
    seoTitle: 'Privacy Policy — Decent Book Store',
    description:
      'Learn how Decent Book Store handles reader accounts, saved libraries, newsletter subscriptions, and Cash on Delivery order details.',
    sections: [
      {
        heading: '1. Information You Provide',
        paragraphs: [
          'When you register an account, subscribe to reading dispatches, submit a contact inquiry, or place a Cash on Delivery (COD) physical book order on Decent Book Store, we collect only the details necessary to provide that service—such as your name, email address, delivery address, PIN code, and phone number.',
          'You can browse our book catalog, categories, author profiles, and collections without creating an account.',
        ],
      },
      {
        heading: '2. How We Use Reader & Order Information',
        paragraphs: [
          'Account data is used solely to sync your saved books and reading lists across sessions and secure your login session. Cash on Delivery order details are used to confirm stock availability, dispatch physical books, and notify you about order updates.',
          'We do not sell or rent reader email addresses, phone numbers, or delivery records to third-party advertisers.',
        ],
      },
      {
        heading: '3. Sessions, Cookies & Security',
        paragraphs: [
          'Signed-in sessions use secure HTTP-only cookies and rotated session versioning so changing your password or clicking "Sign Out All Devices" revokes prior active tokens immediately.',
        ],
      },
      {
        heading: '4. Contact & Data Requests',
        paragraphs: [
          `For questions regarding your saved reader data or to request deletion of your account or inquiry records, write to ${BRAND_IDENTITY.email} or call ${BRAND_IDENTITY.displayPhone}.`,
        ],
      },
    ],
  },
  terms: {
    path: '/terms',
    eyebrow: 'Store Terms',
    title: 'Terms & Conditions',
    seoTitle: 'Terms & Conditions — Decent Book Store',
    description:
      'Review the Terms & Conditions for using Decent Book Store, reader accounts, catalog information, and Cash on Delivery orders.',
    sections: [
      {
        heading: '1. Platform Purpose & Catalog Accuracy',
        paragraphs: [
          'Decent Book Store is an online book discovery platform and physical book catalog based in Hyderabad, Telangana. Book descriptions, categories, topics, stock status, and Indian Rupee (INR) prices are maintained transparently and updated periodically.',
          'While we verify publication and syllabus information carefully, edition availability and pricing may change before an order is confirmed.',
        ],
      },
      {
        heading: '2. Reader Accounts & Appropriate Use',
        paragraphs: [
          'When creating a reader account, you agree to provide accurate contact information and keep your login credentials confidential. Administrative tools are strictly restricted to authorized store personnel.',
          'Automated scraping that degrades service availability or attempts to abuse form/order endpoints is prohibited.',
        ],
      },
      {
        heading: '3. Cash on Delivery Orders',
        paragraphs: [
          'Orders placed through Decent Book Store are processed on a Cash on Delivery (COD) basis. Submitting an order constitutes a request for physical dispatch subject to stock verification and serviceable Indian PIN code coverage.',
        ],
      },
      {
        heading: '4. Store Contact Information',
        paragraphs: [
          `Operated by ${BRAND_IDENTITY.name}, ${BRAND_IDENTITY.fullAddressLine}. Support email: ${BRAND_IDENTITY.email}, Phone: ${BRAND_IDENTITY.displayPhone}.`,
        ],
      },
    ],
  },
  'shipping-cod': {
    path: '/shipping-and-cod-policy',
    eyebrow: 'Fulfillment & Returns',
    title: 'Shipping, Cash on Delivery (COD) & Return Policy',
    seoTitle: 'Shipping & Cash on Delivery (COD) Policy — Decent Book Store',
    description:
      'Clear Cash on Delivery ordering, Indian PIN code verification, order cancellation, and damaged-book return guidelines for Decent Book Store.',
    sections: [
      {
        heading: '1. Cash on Delivery (COD) Ordering',
        paragraphs: [
          'Decent Book Store supports Cash on Delivery across serviceable Indian PIN codes. You pay in cash when the physical books are delivered—no online card, net-banking, or UPI prepayment is collected on this website.',
          'Each order requires a valid recipient name, active 10-digit Indian mobile number, complete street address, city, state, and 6-digit Indian PIN code.',
        ],
      },
      {
        heading: '2. Order Confirmation & Dispatch',
        paragraphs: [
          'Once your single-book or multi-item Reading Bag order is submitted, stock is reserved immediately and our store team confirms dispatch readiness via phone or email.',
          'Please verify your delivery address and mobile number carefully at checkout so courier coordination runs smoothly.',
        ],
      },
      {
        heading: '3. Cancellations & Damaged/Wrong Items',
        paragraphs: [
          `If you need to cancel a pending order before dispatch, or if a delivered book arrives physically damaged or differs from the edition ordered, contact Decent Book Store directly at ${BRAND_IDENTITY.displayPhone} or ${BRAND_IDENTITY.email} with your Order Number (e.g. DBS-...) for prompt replacement or resolution.`,
        ],
      },
    ],
  },
};

export const PolicyPage: React.FC<{ kind: PolicyKind }> = ({ kind }) => {
  const cfg = POLICY_MAP[kind];

  useEffect(() => {
    const origin = window.location.origin;
    applySeo({
      title: cfg.seoTitle,
      description: cfg.description,
      canonicalPath: cfg.path,
      schema: buildBreadcrumbSchemaNode(origin, [
        { name: 'Home', path: '/' },
        { name: cfg.title, path: cfg.path },
      ]),
    });
  }, [cfg]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1F4E46]">
        {cfg.eyebrow}
      </p>
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1917] mt-1.5 leading-tight">
        {cfg.title}
      </h1>
      <p className="mt-3 text-sm sm:text-base text-[#4A463F] leading-relaxed">
        {cfg.description}
      </p>

      <div className="mt-9 space-y-7 text-sm sm:text-base text-[#4A463F] leading-relaxed">
        {cfg.sections.map((section) => (
          <section key={section.heading} className="pt-6 border-t border-[#E2DDD3] space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1A1917]">
              {section.heading}
            </h2>
            {section.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-12 pt-8 border-t border-[#E2DDD3] flex flex-wrap gap-3">
        <Link
          to="/contact"
          className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold inline-flex items-center"
        >
          Contact Store Support
        </Link>
        <Link
          to="/discover"
          className="min-h-[42px] px-5 py-2 rounded-xl border border-[#CFC8BA] bg-white text-[#1A1917] text-sm font-medium inline-flex items-center"
        >
          Explore Books
        </Link>
      </div>
    </div>
  );
};
