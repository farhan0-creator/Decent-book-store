export interface SeoPayload {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: string;
  ogImage?: string;
  noindex?: boolean;
  schema?: Record<string, unknown> | Record<string, unknown>[];
}

export function applySeo(payload: SeoPayload) {
  if (typeof document === 'undefined') return;

  const fullTitle = payload.title.includes('Decent Book Store')
    ? payload.title
    : `${payload.title} — Decent Book Store`;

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

  const path = payload.canonicalPath || window.location.pathname;
  const canonicalUrl = `${window.location.origin}${path}`;

  setMeta('meta[name="description"]', 'name', 'description', payload.description);
  setMeta('meta[name="robots"]', 'name', 'robots', payload.noindex ? 'noindex, nofollow' : 'index, follow');

  setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Decent Book Store');
  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', payload.description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', payload.ogType || 'website');
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', payload.description);

  if (payload.ogImage) {
    const absImg = payload.ogImage.startsWith('http')
      ? payload.ogImage
      : `${window.location.origin}${payload.ogImage}`;
    setMeta('meta[property="og:image"]', 'property', 'og:image', absImg);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absImg);
  }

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
  if (payload.schema) {
    const script = document.createElement('script');
    script.id = 'decent-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(payload.schema);
    document.head.appendChild(script);
  }
}
