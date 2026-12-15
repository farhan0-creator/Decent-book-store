import type { Request } from 'express';
import { db } from './db.ts';
import { mapAuthorRow, mapBookRow, mapCategoryRow, mapCollectionRow } from './mappers.ts';
import { BRAND_GEO_FAQS, BRAND_IDENTITY, DISCOVERY_GUIDES } from '../src/data/brandKnowledge.ts';
import { formatSeoTitle, resolveAbsoluteUrl } from '../src/utils/seo.ts';

export interface ServerSeoSnapshot {
  statusCode: number;
  title: string;
  description: string;
  canonicalPath: string;
  noindex: boolean;
  ogType: string;
  ogImage: string;
  graphNodes: Record<string, unknown>[];
  semanticHtml: string;
}

export function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function resolveRequestOrigin(req: Pick<Request, 'protocol' | 'get' | 'headers'>): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'http';
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`.replace(/\/$/, '');
}

function getServerVerifiedSocialSameAs(): string[] {
  const raw = process.env.SOCIAL_SAME_AS || process.env.VITE_SOCIAL_PROFILES || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^https:\/\/[^\s]+$/i.test(s));
}

export function buildServerGraph(
  origin: string,
  canonicalPath: string,
  title: string,
  description: string,
  extraNodes: Record<string, unknown>[]
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/$/, '');
  const sameAs = getServerVerifiedSocialSameAs();
  const pageUrl = resolveAbsoluteUrl(cleanOrigin, canonicalPath);
  const logoUrl = resolveAbsoluteUrl(cleanOrigin, BRAND_IDENTITY.defaultOgImage);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['BookStore', 'Organization'],
        '@id': `${cleanOrigin}/#organization`,
        name: BRAND_IDENTITY.name,
        alternateName: [...BRAND_IDENTITY.alternateNames],
        url: cleanOrigin,
        logo: { '@type': 'ImageObject', url: logoUrl },
        image: logoUrl,
        description: BRAND_IDENTITY.officialDescription,
        telephone: BRAND_IDENTITY.telephone,
        email: BRAND_IDENTITY.email,
        address: {
          '@type': 'PostalAddress',
          ...BRAND_IDENTITY.address,
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: BRAND_IDENTITY.telephone,
          email: BRAND_IDENTITY.email,
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['English', 'Hindi', 'Telugu'],
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${cleanOrigin}/#website`,
        name: BRAND_IDENTITY.name,
        alternateName: [...BRAND_IDENTITY.alternateNames],
        url: cleanOrigin,
        description: BRAND_IDENTITY.officialDescription,
        publisher: { '@id': `${cleanOrigin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${cleanOrigin}/discover?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: title,
        description,
        isPartOf: { '@id': `${cleanOrigin}/#website` },
        about: { '@id': `${cleanOrigin}/#organization` },
      },
      ...extraNodes,
    ],
  };
}

function buildNavFooterSnapshot(): string {
  return `
    <header>
      <nav aria-label="Primary navigation">
        <a href="/">Decent Book Store</a>
        <a href="/discover">Discover Books</a>
        <a href="/categories">Categories</a>
        <a href="/authors">Authors</a>
        <a href="/collections">Collections</a>
        <a href="/guides">Reading Guides</a>
        <a href="/studio">Interactive Spine Shelf</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
      </nav>
    </header>
  `;
}

function buildFaqSnapshotHtml(): string {
  const faqHtml = BRAND_GEO_FAQS.map(
    (item) => `<article><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></article>`
  ).join('');
  return `<section aria-label="Frequently Asked Questions about Decent Book Store"><h2>About Decent Book Store</h2>${faqHtml}</section>`;
}

function wrapSemanticShell(bodyHtml: string): string {
  return `
    <div data-ssr-seo-snapshot="true">
      ${buildNavFooterSnapshot()}
      <main>${bodyHtml}</main>
      <footer>
        <p>${escapeHtml(BRAND_IDENTITY.name)} — ${escapeHtml(BRAND_IDENTITY.officialDescription)}</p>
        <p>${escapeHtml(BRAND_IDENTITY.fullAddressLine)} · ${escapeHtml(BRAND_IDENTITY.displayPhone)}</p>
        <nav aria-label="Store policies">
          <a href="/privacy-policy">Privacy Policy</a>
          <a href="/terms">Terms &amp; Conditions</a>
          <a href="/shipping-and-cod-policy">Shipping &amp; COD Policy</a>
        </nav>
      </footer>
    </div>
  `.trim();
}

const BOOK_SELECT = `
  SELECT b.*, a.name AS author_name, a.slug AS author_slug,
         c.name AS category_name, c.slug AS category_slug
  FROM books b
  JOIN authors a ON b.author_id = a.id
  JOIN categories c ON b.category_id = c.id
`;

export function resolveSeoSnapshot(
  pathname: string,
  origin: string,
  hasQueryParams = false
): ServerSeoSnapshot {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  // Private / Admin / Auth pages (strictly noindex)
  if (
    cleanPath.startsWith('/admin') ||
    cleanPath === '/account' ||
    cleanPath === '/library' ||
    cleanPath === '/reset-password'
  ) {
    return {
      statusCode: 200,
      title: formatSeoTitle('Reader & Store Account'),
      description: 'Private account and store administration area on Decent Book Store.',
      canonicalPath: cleanPath,
      noindex: true,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [],
      semanticHtml: wrapSemanticShell(`<h1>Decent Book Store Account</h1><p>Sign in to continue.</p>`),
    };
  }

  // Homepage (Primary Brand Dominance)
  if (cleanPath === '/') {
    const featuredBooks = db
      .prepare(`${BOOK_SELECT} WHERE b.is_published = 1 AND b.is_featured = 1 ORDER BY b.created_at DESC LIMIT 8`)
      .all()
      .map(mapBookRow);
    const categories = db.prepare(`SELECT name, slug, description FROM categories ORDER BY display_order ASC LIMIT 12`).all() as Array<{
      name: string;
      slug: string;
      description: string;
    }>;

    const booksHtml = featuredBooks
      .map(
        (b) =>
          `<li><a href="/books/${escapeHtml(b.slug)}">${escapeHtml(b.title)} by ${escapeHtml(b.authorName)} — ₹${b.priceInr}</a></li>`
      )
      .join('');
    const catsHtml = categories
      .map((c) => `<li><a href="/categories/${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`)
      .join('');

    return {
      statusCode: 200,
      title: BRAND_IDENTITY.homeSeoTitle,
      description: BRAND_IDENTITY.homeSeoDescription,
      canonicalPath: '/',
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': 'FAQPage',
          mainEntity: BRAND_GEO_FAQS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>Decent Book Store: Discover Books, Authors &amp; Collections</h1>
        <p>${escapeHtml(BRAND_IDENTITY.officialDescription)}</p>
        <section><h2>Featured Books</h2><ul>${booksHtml}</ul></section>
        <section><h2>Book Categories</h2><ul>${catsHtml}</ul></section>
        ${buildFaqSnapshotHtml()}
      `),
    };
  }

  // Discover Catalog (canonicalized to /discover; parameterized searches are noindex to prevent crawl bloat)
  if (cleanPath === '/discover') {
    const books = db.prepare(`${BOOK_SELECT} WHERE b.is_published = 1 ORDER BY b.view_count DESC LIMIT 20`).all().map(mapBookRow);
    const listHtml = books
      .map(
        (b) =>
          `<li><a href="/books/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> by ${escapeHtml(b.authorName)} (${escapeHtml(b.categoryName)}) — ₹${b.priceInr}</li>`
      )
      .join('');
    return {
      statusCode: 200,
      title: formatSeoTitle('Discover Books — Browse Titles, Authors & Topics'),
      description: 'Search and filter books across genres, authors, academic boards, and topics on Decent Book Store.',
      canonicalPath: '/discover',
      noindex: hasQueryParams,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': 'CollectionPage',
          name: 'Discover Books — Decent Book Store',
          url: resolveAbsoluteUrl(origin, '/discover'),
        },
      ],
      semanticHtml: wrapSemanticShell(`<h1>Discover Books on Decent Book Store</h1><ul>${listHtml}</ul>`),
    };
  }

  // Book Detail Page
  if (cleanPath.startsWith('/books/')) {
    const slug = decodeURIComponent(cleanPath.slice('/books/'.length));
    const row = db.prepare(`${BOOK_SELECT} WHERE b.slug = ? AND b.is_published = 1`).get(slug);
    if (!row) {
      return {
        statusCode: 404,
        title: formatSeoTitle('Book Not Found'),
        description: 'The requested book could not be found on Decent Book Store.',
        canonicalPath: cleanPath,
        noindex: true,
        ogType: 'website',
        ogImage: BRAND_IDENTITY.defaultOgImage,
        graphNodes: [],
        semanticHtml: wrapSemanticShell(`<h1>Book Not Found</h1><p><a href="/discover">Return to Discover</a></p>`),
      };
    }

    const book = mapBookRow(row);
    const canonicalPath = `/books/${book.slug}`;
    const bookUrl = resolveAbsoluteUrl(origin, canonicalPath);
    const imgUrl = resolveAbsoluteUrl(origin, book.coverUrl || BRAND_IDENTITY.defaultOgImage);
    const inStock = book.isInStock !== false && (book.stockCount === undefined || book.stockCount > 0);

    return {
      statusCode: 200,
      title: formatSeoTitle(`${book.title} by ${book.authorName}`),
      description: book.description || `${book.title} by ${book.authorName} — available on Decent Book Store.`,
      canonicalPath,
      noindex: false,
      ogType: 'book',
      ogImage: book.coverUrl || BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': ['Book', 'Product'],
          '@id': `${bookUrl}#book`,
          name: book.title,
          url: bookUrl,
          image: imgUrl,
          bookFormat: 'https://schema.org/Hardcover',
          author: {
            '@type': 'Person',
            name: book.authorName,
            url: resolveAbsoluteUrl(origin, `/authors/${book.authorSlug}`),
          },
          genre: book.categoryName,
          description: book.description,
          publisher: {
            '@type': 'Organization',
            name: book.publisher || BRAND_IDENTITY.name,
          },
          brand: { '@id': `${origin.replace(/\/$/, '')}/#organization` },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: book.priceInr || 399,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            url: bookUrl,
            seller: { '@id': `${origin.replace(/\/$/, '')}/#organization` },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
            { '@type': 'ListItem', position: 2, name: book.categoryName, item: resolveAbsoluteUrl(origin, `/categories/${book.categorySlug}`) },
            { '@type': 'ListItem', position: 3, name: book.title, item: bookUrl },
          ],
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>${escapeHtml(book.title)}</h1>
        <p>By <a href="/authors/${escapeHtml(book.authorSlug)}">${escapeHtml(book.authorName)}</a> in <a href="/categories/${escapeHtml(book.categorySlug)}">${escapeHtml(book.categoryName)}</a> · ₹${book.priceInr} (${inStock ? 'In Stock — Cash on Delivery' : 'Out of Stock'})</p>
        <p>${escapeHtml(book.description)}</p>
        ${book.overview ? `<section><h2>Book Overview</h2><p>${escapeHtml(book.overview)}</p></section>` : ''}
        ${book.whyExplore ? `<section><h2>Why Explore This Book</h2><p>${escapeHtml(book.whyExplore)}</p></section>` : ''}
      `),
    };
  }

  // Categories Index & Detail
  if (cleanPath === '/categories') {
    const categories = db.prepare(`SELECT * FROM categories ORDER BY display_order ASC`).all().map(mapCategoryRow);
    return {
      statusCode: 200,
      title: formatSeoTitle('Book Categories — Browse Genres & Academic Subjects'),
      description: 'Browse TG SSC, CBSE, NCERT, NEET, Indian Magazines, Novels, Psychology, Philosophy, and History books on Decent Book Store.',
      canonicalPath: '/categories',
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [],
      semanticHtml: wrapSemanticShell(
        `<h1>Book Categories on Decent Book Store</h1><ul>${categories
          .map((c) => `<li><a href="/categories/${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`)
          .join('')}</ul>`
      ),
    };
  }

  if (cleanPath.startsWith('/categories/')) {
    const slug = decodeURIComponent(cleanPath.slice('/categories/'.length));
    const row = db.prepare(`SELECT * FROM categories WHERE slug = ?`).get(slug);
    if (!row) {
      return {
        statusCode: 404,
        title: formatSeoTitle('Category Not Found'),
        description: 'This category could not be found on Decent Book Store.',
        canonicalPath: cleanPath,
        noindex: true,
        ogType: 'website',
        ogImage: BRAND_IDENTITY.defaultOgImage,
        graphNodes: [],
        semanticHtml: wrapSemanticShell(`<h1>Category Not Found</h1>`),
      };
    }
    const category = mapCategoryRow(row);
    const books = db.prepare(`${BOOK_SELECT} WHERE b.category_id = ? AND b.is_published = 1 ORDER BY b.view_count DESC`).all(category.id).map(mapBookRow);
    const canonicalPath = `/categories/${category.slug}`;
    return {
      statusCode: 200,
      title: formatSeoTitle(`${category.name} Books`),
      description: category.description || `Explore ${category.name} books on Decent Book Store.`,
      canonicalPath,
      noindex: false,
      ogType: 'website',
      ogImage: category.imageUrl || BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': 'CollectionPage',
          name: `${category.name} Books — Decent Book Store`,
          description: category.description,
          url: resolveAbsoluteUrl(origin, canonicalPath),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
            { '@type': 'ListItem', position: 2, name: 'Categories', item: resolveAbsoluteUrl(origin, '/categories') },
            { '@type': 'ListItem', position: 3, name: category.name, item: resolveAbsoluteUrl(origin, canonicalPath) },
          ],
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>${escapeHtml(category.name)}</h1>
        <p>${escapeHtml(category.description)}</p>
        <ul>${books.map((b) => `<li><a href="/books/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> by ${escapeHtml(b.authorName)} — ₹${b.priceInr}</li>`).join('')}</ul>
      `),
    };
  }

  // Authors Index & Detail
  if (cleanPath === '/authors') {
    const authors = db.prepare(`SELECT * FROM authors ORDER BY name ASC`).all().map(mapAuthorRow);
    return {
      statusCode: 200,
      title: formatSeoTitle('Authors — Writers, Educators & Thinkers'),
      description: 'Discover authors, educators, and writers featured across the Decent Book Store catalog.',
      canonicalPath: '/authors',
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [],
      semanticHtml: wrapSemanticShell(
        `<h1>Authors Featured on Decent Book Store</h1><ul>${authors
          .map((a) => `<li><a href="/authors/${escapeHtml(a.slug)}">${escapeHtml(a.name)}</a> — ${escapeHtml(a.biography)}</li>`)
          .join('')}</ul>`
      ),
    };
  }

  if (cleanPath.startsWith('/authors/')) {
    const slug = decodeURIComponent(cleanPath.slice('/authors/'.length));
    const row = db.prepare(`SELECT * FROM authors WHERE slug = ?`).get(slug);
    if (!row) {
      return {
        statusCode: 404,
        title: formatSeoTitle('Author Not Found'),
        description: 'Author profile not found on Decent Book Store.',
        canonicalPath: cleanPath,
        noindex: true,
        ogType: 'website',
        ogImage: BRAND_IDENTITY.defaultOgImage,
        graphNodes: [],
        semanticHtml: wrapSemanticShell(`<h1>Author Not Found</h1>`),
      };
    }
    const author = mapAuthorRow(row);
    const books = db.prepare(`${BOOK_SELECT} WHERE b.author_id = ? AND b.is_published = 1 ORDER BY b.created_at DESC`).all(author.id).map(mapBookRow);
    const canonicalPath = `/authors/${author.slug}`;
    return {
      statusCode: 200,
      title: formatSeoTitle(`${author.name} — Author Profile & Books`),
      description: author.biography || `Explore books by ${author.name} on Decent Book Store.`,
      canonicalPath,
      noindex: false,
      ogType: 'profile',
      ogImage: author.portraitUrl || BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': 'Person',
          name: author.name,
          description: author.biography,
          url: resolveAbsoluteUrl(origin, canonicalPath),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
            { '@type': 'ListItem', position: 2, name: 'Authors', item: resolveAbsoluteUrl(origin, '/authors') },
            { '@type': 'ListItem', position: 3, name: author.name, item: resolveAbsoluteUrl(origin, canonicalPath) },
          ],
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>${escapeHtml(author.name)}</h1>
        <p>${escapeHtml(author.biography)}</p>
        <h2>Books by ${escapeHtml(author.name)}</h2>
        <ul>${books.map((b) => `<li><a href="/books/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> — ₹${b.priceInr}</li>`).join('')}</ul>
      `),
    };
  }

  // Collections Index & Detail
  if (cleanPath === '/collections') {
    const collections = db.prepare(`SELECT * FROM collections WHERE is_published = 1 ORDER BY display_order ASC`).all().map(mapCollectionRow);
    return {
      statusCode: 200,
      title: formatSeoTitle('Curated Collections — Thematic Reading Lists'),
      description: 'Browse thematic reading lists and curated book shelves assembled by Decent Book Store.',
      canonicalPath: '/collections',
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [],
      semanticHtml: wrapSemanticShell(
        `<h1>Curated Book Collections</h1><ul>${collections
          .map((c) => `<li><a href="/collections/${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.description)}</li>`)
          .join('')}</ul>`
      ),
    };
  }

  if (cleanPath.startsWith('/collections/')) {
    const slug = decodeURIComponent(cleanPath.slice('/collections/'.length));
    const row = db.prepare(`SELECT * FROM collections WHERE slug = ? AND is_published = 1`).get(slug);
    if (!row) {
      return {
        statusCode: 404,
        title: formatSeoTitle('Collection Not Found'),
        description: 'Collection not found on Decent Book Store.',
        canonicalPath: cleanPath,
        noindex: true,
        ogType: 'website',
        ogImage: BRAND_IDENTITY.defaultOgImage,
        graphNodes: [],
        semanticHtml: wrapSemanticShell(`<h1>Collection Not Found</h1>`),
      };
    }
    const col = mapCollectionRow(row);
    const books = db
      .prepare(`${BOOK_SELECT} JOIN collection_books cb ON cb.book_id = b.id WHERE cb.collection_id = ? AND b.is_published = 1 ORDER BY cb.sort_order ASC`)
      .all(col.id)
      .map(mapBookRow);
    const canonicalPath = `/collections/${col.slug}`;
    return {
      statusCode: 200,
      title: formatSeoTitle(`${col.name} — Curated Collection`),
      description: col.description,
      canonicalPath,
      noindex: false,
      ogType: 'website',
      ogImage: col.coverUrl || BRAND_IDENTITY.defaultOgImage,
      graphNodes: [
        {
          '@type': 'CollectionPage',
          name: col.name,
          description: col.description,
          url: resolveAbsoluteUrl(origin, canonicalPath),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
            { '@type': 'ListItem', position: 2, name: 'Collections', item: resolveAbsoluteUrl(origin, '/collections') },
            { '@type': 'ListItem', position: 3, name: col.name, item: resolveAbsoluteUrl(origin, canonicalPath) },
          ],
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>${escapeHtml(col.name)}</h1>
        <p>${escapeHtml(col.description)}</p>
        <ul>${books.map((b) => `<li><a href="/books/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> by ${escapeHtml(b.authorName)} — ₹${b.priceInr}</li>`).join('')}</ul>
      `),
    };
  }

  // Editorial Guides Index & Detail
  if (cleanPath === '/guides') {
    return {
      statusCode: 200,
      title: formatSeoTitle('Book Discovery Guides & Study Lists'),
      description: 'Read curated book discovery guides, TG SSC & NCERT study roadmaps, and literary shelf notes from Decent Book Store.',
      canonicalPath: '/guides',
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: [],
      semanticHtml: wrapSemanticShell(
        `<h1>Book Discovery Guides</h1><ul>${DISCOVERY_GUIDES.map(
          (g) => `<li><a href="/guides/${escapeHtml(g.slug)}">${escapeHtml(g.title)}</a> — ${escapeHtml(g.summary)}</li>`
        ).join('')}</ul>`
      ),
    };
  }

  if (cleanPath.startsWith('/guides/')) {
    const slug = decodeURIComponent(cleanPath.slice('/guides/'.length));
    const guide = DISCOVERY_GUIDES.find((g) => g.slug === slug);
    if (!guide) {
      return {
        statusCode: 404,
        title: formatSeoTitle('Guide Not Found'),
        description: 'Reading guide not found on Decent Book Store.',
        canonicalPath: cleanPath,
        noindex: true,
        ogType: 'website',
        ogImage: BRAND_IDENTITY.defaultOgImage,
        graphNodes: [],
        semanticHtml: wrapSemanticShell(`<h1>Guide Not Found</h1>`),
      };
    }
    const canonicalPath = `/guides/${guide.slug}`;
    return {
      statusCode: 200,
      title: formatSeoTitle(guide.title),
      description: guide.summary,
      canonicalPath,
      noindex: false,
      ogType: 'article',
      ogImage: guide.coverImage,
      graphNodes: [
        {
          '@type': 'Article',
          headline: guide.title,
          description: guide.summary,
          datePublished: guide.publishedDate,
          image: resolveAbsoluteUrl(origin, guide.coverImage),
          publisher: { '@id': `${origin.replace(/\/$/, '')}/#organization` },
          author: { '@id': `${origin.replace(/\/$/, '')}/#organization` },
          mainEntityOfPage: resolveAbsoluteUrl(origin, canonicalPath),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
            { '@type': 'ListItem', position: 2, name: 'Reading Guides', item: resolveAbsoluteUrl(origin, '/guides') },
            { '@type': 'ListItem', position: 3, name: guide.title, item: resolveAbsoluteUrl(origin, canonicalPath) },
          ],
        },
      ],
      semanticHtml: wrapSemanticShell(`
        <h1>${escapeHtml(guide.title)}</h1>
        <p>${escapeHtml(guide.summary)}</p>
        ${guide.sections.map((s) => `<section><h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(s.body)}</p></section>`).join('')}
      `),
    };
  }

  // Static Public Routes: Studio, Recommendations, About, Contact, Trust Policies
  const staticPages: Record<string, { title: string; description: string; body: string; extraNodes?: Record<string, unknown>[] }> = {
    '/studio': {
      title: formatSeoTitle('Interactive Spine Shelf Studio'),
      description: 'Pull volumes off the walnut Interactive Spine Shelf on Decent Book Store to inspect covers, prices, and open straight into buying.',
      body: `<h1>Interactive Spine Shelf — Decent Book Store</h1><p>Explore hardcover spines by subject and board syllabus, inspect cover details and transparent pricing, and place Cash on Delivery orders.</p>`,
    },
    '/recommendations': {
      title: formatSeoTitle('Book Recommendations by Interest & Genre'),
      description: 'Get transparent metadata-matched book recommendations on Decent Book Store based on your preferred genres and themes.',
      body: `<h1>Book Recommendations — Decent Book Store</h1><p>Select preferred genres and topics to discover matching books across our catalog.</p>`,
    },
    '/about': {
      title: formatSeoTitle('About Decent Book Store — Our Approach to Book Discovery'),
      description: BRAND_IDENTITY.officialDescription,
      body: `<h1>About Decent Book Store</h1><p>${escapeHtml(BRAND_IDENTITY.officialDescription)}</p>${buildFaqSnapshotHtml()}`,
      extraNodes: [
        {
          '@type': 'FAQPage',
          mainEntity: BRAND_GEO_FAQS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        },
      ],
    },
    '/contact': {
      title: formatSeoTitle('Contact & Frequently Asked Questions'),
      description: 'Reach Decent Book Store in Madannapet Colony, Hyderabad (+91 8688251268) for book availability, COD orders, or support.',
      body: `<h1>Contact Decent Book Store</h1><p>${escapeHtml(BRAND_IDENTITY.fullAddressLine)} · Phone: ${escapeHtml(BRAND_IDENTITY.displayPhone)} · Email: ${escapeHtml(BRAND_IDENTITY.email)}</p>${buildFaqSnapshotHtml()}`,
    },
    '/privacy-policy': {
      title: formatSeoTitle('Privacy Policy'),
      description: 'Read how Decent Book Store collects, uses, and protects your account, reading list, and Cash on Delivery order details.',
      body: `<h1>Privacy Policy — Decent Book Store</h1><p>Details on account security, library persistence, order contact details, and how to contact us regarding your data.</p>`,
    },
    '/terms': {
      title: formatSeoTitle('Terms & Conditions'),
      description: 'Review the Terms & Conditions governing browsing, reader accounts, and Cash on Delivery ordering on Decent Book Store.',
      body: `<h1>Terms &amp; Conditions — Decent Book Store</h1><p>Terms of use for catalog browsing, reader accounts, and Cash on Delivery physical book orders.</p>`,
    },
    '/shipping-and-cod-policy': {
      title: formatSeoTitle('Shipping, Cash on Delivery (COD) & Return Policy'),
      description: 'Clear Cash on Delivery shipping, PIN-code delivery confirmation, cancellation, and damaged-book return guidelines for Decent Book Store.',
      body: `<h1>Shipping &amp; Cash on Delivery Policy — Decent Book Store</h1><p>Physical books are ordered via Cash on Delivery using a valid 6-digit Indian PIN code and 10-digit mobile number.</p>`,
    },
  };

  if (staticPages[cleanPath]) {
    const p = staticPages[cleanPath];
    return {
      statusCode: 200,
      title: p.title,
      description: p.description,
      canonicalPath: cleanPath,
      noindex: false,
      ogType: 'website',
      ogImage: BRAND_IDENTITY.defaultOgImage,
      graphNodes: p.extraNodes || [],
      semanticHtml: wrapSemanticShell(p.body),
    };
  }

  return {
    statusCode: 200,
    title: BRAND_IDENTITY.homeSeoTitle,
    description: BRAND_IDENTITY.homeSeoDescription,
    canonicalPath: cleanPath,
    noindex: false,
    ogType: 'website',
    ogImage: BRAND_IDENTITY.defaultOgImage,
    graphNodes: [],
    semanticHtml: wrapSemanticShell(`<h1>Decent Book Store</h1><p>${escapeHtml(BRAND_IDENTITY.officialDescription)}</p>`),
  };
}

export function injectSeoIntoHtml(templateHtml: string, snapshot: ServerSeoSnapshot, origin: string): string {
  const canonicalUrl = resolveAbsoluteUrl(origin, snapshot.canonicalPath);
  const absOgImage = resolveAbsoluteUrl(origin, snapshot.ogImage || BRAND_IDENTITY.defaultOgImage);
  const robotsContent = snapshot.noindex ? 'noindex, nofollow' : 'index, follow';

  const headTags = [
    `<title>${escapeHtml(snapshot.title)}</title>`,
    `<meta name="description" content="${escapeHtml(snapshot.description)}" />`,
    `<meta name="robots" content="${robotsContent}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:site_name" content="${escapeHtml(BRAND_IDENTITY.name)}" />`,
    `<meta property="og:title" content="${escapeHtml(snapshot.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(snapshot.description)}" />`,
    `<meta property="og:type" content="${escapeHtml(snapshot.ogType)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(absOgImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(snapshot.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(snapshot.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(absOgImage)}" />`,
    `<script id="decent-jsonld" type="application/ld+json">${safeJsonLdStringify(
      buildServerGraph(origin, snapshot.canonicalPath, snapshot.title, snapshot.description, snapshot.graphNodes)
    )}</script>`,
  ].join('\n    ');

  let out = templateHtml;

  // Strip static default title/meta tags before injecting route-accurate head block
  out = out.replace(/<title>[\s\S]*?<\/title>/i, '');
  out = out.replace(/<meta\s+name="(?:description|robots|twitter:[^"]+)"[^>]*\/?>/gi, '');
  out = out.replace(/<meta\s+property="og:[^"]+"[^>]*\/?>/gi, '');
  out = out.replace(/<link\s+rel="canonical"[^>]*\/?>/gi, '');
  out = out.replace(/<script\s+id="decent-jsonld"[\s\S]*?<\/script>/gi, '');

  out = out.replace('</head>', `    ${headTags}\n  </head>`);
  out = out.replace('<div id="root"></div>', `<div id="root">${snapshot.semanticHtml}</div>`);
  return out;
}
