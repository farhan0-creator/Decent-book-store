import test from 'node:test';
import assert from 'node:assert/strict';
import { injectSeoIntoHtml, resolveSeoSnapshot, safeJsonLdStringify } from './seo.ts';

test('resolveSeoSnapshot sets brand title, canonical, and FAQPage for homepage', () => {
  const snap = resolveSeoSnapshot('/', 'https://decent.example');
  assert.equal(snap.statusCode, 200);
  assert.equal(snap.noindex, false);
  assert.equal(snap.title, 'Decent Book Store | Discover Books, Authors & Collections');
  assert.equal(snap.canonicalPath, '/');
  assert.ok(snap.semanticHtml.includes('<h1>Decent Book Store:'));
  assert.ok(snap.graphNodes.some((n) => n['@type'] === 'FAQPage'));
});

test('resolveSeoSnapshot marks admin, account, library, and parameterized discover URLs as noindex', () => {
  assert.equal(resolveSeoSnapshot('/admin', 'https://decent.example').noindex, true);
  assert.equal(resolveSeoSnapshot('/admin/login', 'https://decent.example').noindex, true);
  assert.equal(resolveSeoSnapshot('/account', 'https://decent.example').noindex, true);
  assert.equal(resolveSeoSnapshot('/library', 'https://decent.example').noindex, true);
  assert.equal(resolveSeoSnapshot('/discover', 'https://decent.example', true).noindex, true);
  assert.equal(resolveSeoSnapshot('/discover', 'https://decent.example', false).noindex, false);
});

test('resolveSeoSnapshot returns 404 and noindex for unknown slugs', () => {
  const missingBook = resolveSeoSnapshot('/books/non-existent-slug-99999', 'https://decent.example');
  assert.equal(missingBook.statusCode, 404);
  assert.equal(missingBook.noindex, true);
});

test('injectSeoIntoHtml injects canonical, OG, Twitter, escaped JSON-LD, and crawler HTML into template', () => {
  const template = '<!doctype html><html><head><title>Old</title></head><body><div id="root"></div></body></html>';
  const snap = resolveSeoSnapshot('/guides/navigating-tg-ssc-ncert-and-neet-editions', 'https://decent.example');
  const html = injectSeoIntoHtml(template, snap, 'https://decent.example');

  assert.ok(html.includes('<link rel="canonical" href="https://decent.example/guides/navigating-tg-ssc-ncert-and-neet-editions" />'));
  assert.ok(html.includes('property="og:image"'));
  assert.ok(html.includes('id="decent-jsonld"'));
  assert.ok(html.includes('data-ssr-seo-snapshot="true"'));
  assert.ok(!html.includes('<title>Old</title>'));
});

test('safeJsonLdStringify escapes closing script injection characters', () => {
  const escaped = safeJsonLdStringify({ name: '</script><script>alert(1)</script>' });
  assert.ok(!escaped.includes('</script>'));
  assert.ok(escaped.includes('\\u003c/script\\u003e'));
});
