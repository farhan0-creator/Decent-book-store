import { BRAND_IDENTITY } from '../data/brandKnowledge';

export interface SeoPayload {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: string;
  ogImage?: string;
  noindex?: boolean;
  schema?: Record<string, unknown> | Record<string, unknown>[];
}

export function resolveAbsoluteUrl(origin: string, pathOrUrl: string): string {
  const cleanOrigin = origin.replace(/\/$/, '');
  if (!pathOrUrl) return cleanOrigin;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanOrigin}${normalizedPath}`;
}

export function buildOrganizationSchemaNode(origin: string): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/$/, '');
  const sameAs = BRAND_IDENTITY.getVerifiedSocialLinks();

  return {
    '@type': ['BookStore', 'Organization'],
    '@id': `${cleanOrigin}/#organization`,
    name: BRAND_IDENTITY.name,
    alternateName: [...BRAND_IDENTITY.alternateNames],
    url: cleanOrigin,
    logo: {
      '@type': 'ImageObject',
      url: resolveAbsoluteUrl(cleanOrigin, BRAND_IDENTITY.defaultOgImage),
    },
    image: resolveAbsoluteUrl(cleanOrigin, BRAND_IDENTITY.defaultOgImage),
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
  };
}

export function buildWebsiteSchemaNode(origin: string): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/$/, '');
  return {
    '@type': 'WebSite',
    '@id': `${cleanOrigin}/#website`,
    name: BRAND_IDENTITY.name,
    alternateName: [...BRAND_IDENTITY.alternateNames],
    url: cleanOrigin,
    description: BRAND_IDENTITY.officialDescription,
    publisher: {
      '@id': `${cleanOrigin}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${cleanOrigin}/discover?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildWebPageSchemaNode(params: {
  origin: string;
  canonicalPath: string;
  title: string;
  description: string;
}): Record<string, unknown> {
  const cleanOrigin = params.origin.replace(/\/$/, '');
  const pageUrl = resolveAbsoluteUrl(cleanOrigin, params.canonicalPath);
  return {
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: params.title,
    description: params.description,
    isPartOf: {
      '@id': `${cleanOrigin}/#website`,
    },
    about: {
      '@id': `${cleanOrigin}/#organization`,
    },
  };
}

export function buildBreadcrumbSchemaNode(
  origin: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: resolveAbsoluteUrl(origin, item.path),
    })),
  };
}

export function buildGraphDocument(
  origin: string,
  nodes: Record<string, unknown>[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [buildOrganizationSchemaNode(origin), buildWebsiteSchemaNode(origin), ...nodes],
  };
}

export function formatSeoTitle(title: string): string {
  return title.includes(BRAND_IDENTITY.name) ? title : `${title} — ${BRAND_IDENTITY.name}`;
}

export function applySeo(payload: SeoPayload) {
  if (typeof document === 'undefined') return;

  const fullTitle = formatSeoTitle(payload.title);
  document.title = fullTitle;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const origin = window.location.origin;
  const path = payload.canonicalPath || window.location.pathname;
  const canonicalUrl = resolveAbsoluteUrl(origin, path);
  const absImg = resolveAbsoluteUrl(origin, payload.ogImage || BRAND_IDENTITY.defaultOgImage);

  setMeta('meta[name="description"]', 'name', 'description', payload.description);
  setMeta('meta[name="robots"]', 'name', 'robots', payload.noindex ? 'noindex, nofollow' : 'index, follow');

  setMeta('meta[property="og:locale"]', 'property', 'og:locale', 'en_IN');
  setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', BRAND_IDENTITY.name);
  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', payload.description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', payload.ogType || 'website');
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMeta('meta[property="og:image"]', 'property', 'og:image', absImg);

  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', payload.description);
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absImg);

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  const existingScript = document.getElementById('decent-jsonld');
  if (existingScript) {
    existingScript.remove();
  }

  const pageNode = buildWebPageSchemaNode({
    origin,
    canonicalPath: path,
    title: fullTitle,
    description: payload.description,
  });

  const extraNodes = payload.schema
    ? Array.isArray(payload.schema)
      ? payload.schema
      : [payload.schema]
    : [];

  // Normalize extra nodes if any legacy caller wrapped '@context'
  const cleanedExtras = extraNodes.map((node) => {
    const copy = { ...node };
    delete copy['@context'];
    return copy;
  });

  const graphDoc = buildGraphDocument(origin, [pageNode, ...cleanedExtras]);
  const script = document.createElement('script');
  script.id = 'decent-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(graphDoc);
  document.head.appendChild(script);
}
