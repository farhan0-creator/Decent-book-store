import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCategoryTrack,
  computeRecommendations,
  filterAndSortBooks,
  filterCategoriesByTrack,
  instantSearchCatalog,
  isSafeAssetUrl,
  isValidEmail,
  slugify,
} from './discovery';
import type { Book } from '../types';

const sampleBooks: Book[] = [
  {
    id: 1,
    title: 'Silent Cartography',
    slug: 'silent-cartography',
    authorId: 1,
    authorName: 'Elena Rostova',
    authorSlug: 'elena-rostova',
    categoryId: 1,
    categoryName: 'Fiction',
    categorySlug: 'fiction',
    description: 'An exploration of memory and borders.',
    overview: 'Overview',
    whyExplore: 'Why',
    coverUrl: '/src/assets/images/cover_silent_cartography.jpg',
    topics: ['Memory', 'Geography'],
    themes: ['Identity'],
    publicationInfo: 'Sample',
    publisher: '',
    isVerifiedPub: false,
    isFeatured: true,
    isTrending: false,
    isPublished: true,
    viewCount: 120,
    priceInr: 449,
    createdAt: '2026-01-10T00:00:00Z',
  },
  {
    id: 2,
    title: 'Architecture of the Mind',
    slug: 'architecture-of-the-mind',
    authorId: 2,
    authorName: 'Marcus Vance',
    authorSlug: 'marcus-vance',
    categoryId: 2,
    categoryName: 'Psychology',
    categorySlug: 'psychology',
    description: 'How attention shapes perception.',
    overview: 'Overview',
    whyExplore: 'Why',
    coverUrl: '/src/assets/images/cover_architecture_of_mind.jpg',
    topics: ['Attention', 'Cognition'],
    themes: ['Perception'],
    publicationInfo: 'Sample',
    publisher: '',
    isVerifiedPub: false,
    isFeatured: true,
    isTrending: true,
    isPublished: true,
    viewCount: 240,
    priceInr: 499,
    createdAt: '2026-02-15T00:00:00Z',
  },
  {
    id: 3,
    title: 'The Stoic Notebook',
    slug: 'the-stoic-notebook',
    authorId: 3,
    authorName: 'Julian Mercer',
    authorSlug: 'julian-mercer',
    categoryId: 3,
    categoryName: 'Philosophy',
    categorySlug: 'philosophy',
    description: 'Practical reflections on stillness and attention.',
    overview: 'Overview',
    whyExplore: 'Why',
    coverUrl: '/src/assets/images/cover_stoic_notebook.jpg',
    topics: ['Attention', 'Ethics'],
    themes: ['Stillness'],
    publicationInfo: 'Sample',
    publisher: '',
    isVerifiedPub: false,
    isFeatured: false,
    isTrending: true,
    isPublished: true,
    viewCount: 95,
    priceInr: 349,
    createdAt: '2026-03-01T00:00:00Z',
  },
];

test('computeRecommendations prioritizes selected genres and topics transparently', () => {
  const recs = computeRecommendations({
    books: sampleBooks,
    selectedGenres: ['psychology'],
    selectedTopics: ['Attention'],
    savedBookIds: [],
  });

  assert.equal(recs[0].book.slug, 'architecture-of-the-mind');
  assert.ok(recs[0].reasons.some((r) => r.includes('Psychology')));
  assert.ok(recs[0].reasons.some((r) => r.includes('Attention')));
  assert.equal(recs[1].book.slug, 'the-stoic-notebook');
});

test('computeRecommendations excludes already saved books and uses saved book metadata', () => {
  const recs = computeRecommendations({
    books: sampleBooks,
    selectedGenres: [],
    selectedTopics: [],
    savedBookIds: [2],
  });

  assert.ok(!recs.some((r) => r.book.id === 2));
  assert.equal(recs[0].book.slug, 'the-stoic-notebook');
  assert.ok(recs[0].reasons.some((r) => r.includes('Attention')));
});

test('filterAndSortBooks filters by query, category, and sorts accurately including price', () => {
  const byQuery = filterAndSortBooks(sampleBooks, { query: 'rostova' });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].slug, 'silent-cartography');

  const sortedAlpha = filterAndSortBooks(sampleBooks, { sort: 'alphabetical' });
  assert.deepEqual(
    sortedAlpha.map((b) => b.title),
    ['Architecture of the Mind', 'Silent Cartography', 'The Stoic Notebook']
  );

  const sortedPopular = filterAndSortBooks(sampleBooks, { sort: 'popular' });
  assert.equal(sortedPopular[0].slug, 'architecture-of-the-mind');

  const sortedPriceAsc = filterAndSortBooks(sampleBooks, { sort: 'price-asc' });
  assert.equal(sortedPriceAsc[0].slug, 'the-stoic-notebook');
  assert.equal(sortedPriceAsc[2].slug, 'architecture-of-the-mind');
});

test('classifyCategoryTrack and filterCategoriesByTrack segment categories accurately', () => {
  assert.equal(classifyCategoryTrack('ssc-books'), 'academic');
  assert.equal(classifyCategoryTrack('indian-novels'), 'novels-magazines');
  assert.equal(classifyCategoryTrack('psychology'), 'general');

  const cats = [
    { name: 'SSC Books', slug: 'ssc-books', description: 'Telangana 10th board guides' },
    { name: 'Indian Novels', slug: 'indian-novels', description: 'Literary fiction' },
    { name: 'Psychology', slug: 'psychology', description: 'Human mind' },
  ];

  assert.equal(filterCategoriesByTrack(cats, 'academic').length, 1);
  assert.equal(filterCategoriesByTrack(cats, 'novels-magazines').length, 1);
  assert.equal(filterCategoriesByTrack(cats, 'all', 'telangana').length, 1);
});

test('instantSearchCatalog ranks exact/prefix matches across books, categories, and authors', () => {
  const result = instantSearchCatalog({
    books: sampleBooks,
    categories: [{ name: 'Psychology', slug: 'psychology', description: 'Attention studies' }],
    authors: [{ name: 'Marcus Vance', slug: 'marcus-vance', expertise: ['Cognitive Science'] }],
    query: 'mind',
  });

  assert.equal(result.books[0].slug, 'architecture-of-the-mind');
  assert.equal(result.categories.length, 0);

  const authorResult = instantSearchCatalog({
    books: sampleBooks,
    categories: [{ name: 'Psychology', slug: 'psychology', description: 'Attention studies' }],
    authors: [{ name: 'Marcus Vance', slug: 'marcus-vance', expertise: ['Cognitive Science'] }],
    query: 'marcus',
  });

  assert.equal(authorResult.authors[0].slug, 'marcus-vance');
  assert.equal(authorResult.books[0].slug, 'architecture-of-the-mind');
});

test('slugify, isValidEmail, and isSafeAssetUrl enforce expected rules', () => {
  assert.equal(slugify('Books That Change Perspectives!'), 'books-that-change-perspectives');
  assert.equal(isValidEmail('mohammednizam7290@gmail.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isSafeAssetUrl('/src/assets/images/test.jpg'), true);
  assert.equal(isSafeAssetUrl('https://example.com/cover.jpg'), true);
  assert.equal(isSafeAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetUrl('//evil.example.com/x.png'), false);
});
