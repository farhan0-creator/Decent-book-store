import test from 'node:test';
import assert from 'node:assert/strict';
import type { Book } from '../types';
import {
  buildBookSpreadPages,
  calculateStudyPlan,
  compareTwoBooks,
  getBookSpineSpec,
  sortShelfBooks,
} from './studioLogic';

const makeBook = (overrides: Partial<Book>): Book => ({
  id: 1,
  title: 'Sample Book',
  slug: 'sample-book',
  authorId: 1,
  authorName: 'Author One',
  authorSlug: 'author-one',
  categoryId: 1,
  categoryName: 'SSC Books',
  categorySlug: 'ssc-books',
  description: 'A detailed description.',
  overview: 'A thorough editorial overview.',
  whyExplore: 'Essential foundational reading.',
  coverUrl: '/assets/sample.jpg',
  topics: ['Biology', 'Genetics'],
  themes: ['Board Prep'],
  publicationInfo: '2025 Edition',
  publisher: 'SCERT Telangana',
  isVerifiedPub: true,
  isFeatured: true,
  isTrending: false,
  isPublished: true,
  viewCount: 100,
  priceInr: 250,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

test('sortShelfBooks respects board priority and price sorting', () => {
  const books = [
    makeBook({ id: 1, title: 'Novel', categorySlug: 'indian-novels', priceInr: 450, viewCount: 500 }),
    makeBook({ id: 2, title: 'SSC Bio', categorySlug: 'ssc-books', priceInr: 145, viewCount: 200 }),
    makeBook({ id: 3, title: 'NEET Chem', categorySlug: 'neet-books', priceInr: 620, viewCount: 300 }),
  ];

  const byBoard = sortShelfBooks(books, 'board');
  assert.deepEqual(
    byBoard.map((b) => b.id),
    [2, 3, 1]
  );

  const byPriceAsc = sortShelfBooks(books, 'price-asc');
  assert.deepEqual(
    byPriceAsc.map((b) => b.id),
    [2, 1, 3]
  );
});

test('calculateStudyPlan computes pace, total INR, and free delivery eligibility', () => {
  const books = [
    makeBook({ id: 1, categorySlug: 'ssc-books', priceInr: 200 }),
    makeBook({ id: 2, categorySlug: 'ncert-books', priceInr: 450 }),
    makeBook({ id: 3, categorySlug: 'indian-novels', priceInr: 350 }),
  ];

  const plan = calculateStudyPlan({
    books,
    selectedCategorySlugs: ['ssc-books', 'ncert-books'],
    examDays: 30,
    dailyMinutes: 60,
  });

  assert.equal(plan.matchedBooks.length, 2);
  assert.equal(plan.totalPriceInr, 650);
  assert.equal(plan.estimatedPages, 530);
  assert.equal(plan.pagesPerDay, 18);
  assert.equal(plan.freeDeliveryEligible, true);
  assert.equal(plan.amountToFreeDelivery, 0);
  assert.equal(plan.paceLabel, 'Balanced');
});

test('compareTwoBooks identifies price gap, shared topics, and unique topics', () => {
  const bookA = makeBook({
    id: 10,
    categorySlug: 'ssc-books',
    priceInr: 160,
    topics: ['Optics', 'Electricity', 'Acids'],
    themes: ['Board Exam'],
  });
  const bookB = makeBook({
    id: 11,
    categorySlug: 'cbse-books',
    priceInr: 485,
    topics: ['Electricity', 'Magnetism'],
    themes: ['Board Exam'],
  });

  const diff = compareTwoBooks(bookA, bookB);
  assert.equal(diff.priceDifferenceInr, 325);
  assert.equal(diff.cheaperBookId, 10);
  assert.equal(diff.sameCategory, false);
  assert.deepEqual(diff.sharedTopics, ['Electricity', 'Board Exam']);
  assert.deepEqual(diff.uniqueTopicsA, ['Optics', 'Acids']);
  assert.deepEqual(diff.uniqueTopicsB, ['Magnetism']);
});

test('buildBookSpreadPages generates 4 structured readable spread pages', () => {
  const book = makeBook({ id: 5, title: 'Biology Class 10' });
  const pages = buildBookSpreadPages(book);
  assert.equal(pages.length, 4);
  assert.equal(pages[0].pageNumber, 1);
  assert.equal(pages[3].heading, 'Reading & Study Notes');
});

test('getBookSpineSpec computes physical dimensions, thickness, and material finish', () => {
  const neetBook = makeBook({ id: 4, categorySlug: 'neet-books' });
  const magBook = makeBook({ id: 4, categorySlug: 'indian-magazines' });
  const neetSpec = getBookSpineSpec(neetBook, 0);
  const magSpec = getBookSpineSpec(magBook, 0);
  assert.ok(neetSpec.widthPx > magSpec.widthPx);
  assert.ok(neetSpec.heightPx >= 220);
});
