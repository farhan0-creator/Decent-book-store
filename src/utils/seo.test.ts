import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBreadcrumbSchemaNode,
  buildGraphDocument,
  buildOrganizationSchemaNode,
  buildWebsiteSchemaNode,
  formatSeoTitle,
  resolveAbsoluteUrl,
} from './seo';
import { BRAND_GEO_FAQS, BRAND_IDENTITY, DISCOVERY_GUIDES } from '../data/brandKnowledge';

test('brand identity exposes exact homepage SEO title and official description', () => {
  assert.equal(BRAND_IDENTITY.homeSeoTitle, 'Decent Book Store | Discover Books, Authors & Collections');
  assert.ok(BRAND_IDENTITY.officialDescription.includes('Decent Book Store'));
  assert.ok(BRAND_GEO_FAQS.length >= 5);
  assert.ok(DISCOVERY_GUIDES.length >= 4);
});

test('Schema.org Knowledge Graph shares consistent @id between Organization, WebSite, and Breadcrumbs', () => {
  const origin = 'https://decentbookstore.example';
  const org = buildOrganizationSchemaNode(origin);
  const site = buildWebsiteSchemaNode(origin);
  const doc = buildGraphDocument(origin, [
    buildBreadcrumbSchemaNode(origin, [
      { name: 'Home', path: '/' },
      { name: 'Discover', path: '/discover' },
    ]),
  ]);

  assert.equal(org['@id'], 'https://decentbookstore.example/#organization');
  assert.equal(site['@id'], 'https://decentbookstore.example/#website');
  assert.deepEqual(site.publisher, { '@id': 'https://decentbookstore.example/#organization' });
  assert.equal((doc['@graph'] as unknown[]).length, 3);
});

test('formatSeoTitle avoids duplicating Decent Book Store suffix', () => {
  assert.equal(
    formatSeoTitle('Decent Book Store | Discover Books, Authors & Collections'),
    'Decent Book Store | Discover Books, Authors & Collections'
  );
  assert.equal(formatSeoTitle('Privacy Policy'), 'Privacy Policy — Decent Book Store');
  assert.equal(resolveAbsoluteUrl('https://example.com/', 'guides/test'), 'https://example.com/guides/test');
});
