import test from 'node:test';
import assert from 'node:assert/strict';
import type { Book } from '../types';
import {
  buildBlindDateClues,
  clampPitch,
  computeBuyingSummary,
  computeDragOrbitAngles,
  normalizeYaw,
} from './interactiveShowcase';

const SAMPLE_BOOK: Book = {
  id: 99,
  title: 'Monsoon Over Charminar',
  slug: 'monsoon-over-charminar',
  authorId: 12,
  authorName: 'Aarav Rao',
  authorSlug: 'aarav-rao',
  categoryId: 5,
  categoryName: 'Indian Novels',
  categorySlug: 'indian-novels',
  description: 'A luminous portrait of old Hyderabad rainstorms and bookbinders.',
  overview: 'Full literary chronicle.',
  whyExplore: 'Rich sense of place.',
  coverUrl: '',
  topics: ['Hyderabad', 'Heritage', 'Monsoon'],
  themes: ['Memory', 'Craft'],
  publisher: 'Deccan Literary Press',
  publicationInfo: 'First Edition',
  isVerifiedPub: true,
  isFeatured: true,
  isTrending: false,
  isPublished: true,
  viewCount: 42,
  priceInr: 399,
  createdAt: '2026-01-01T00:00:00Z',
};

test('normalizeYaw wraps angles cleanly within -180 to 180', () => {
  assert.equal(normalizeYaw(190), -170);
  assert.equal(normalizeYaw(-190), 170);
  assert.equal(normalizeYaw(360), 0);
});

test('clampPitch restricts vertical tilt within safe inspection bounds', () => {
  assert.equal(clampPitch(60), 28);
  assert.equal(clampPitch(-45), -28);
  assert.equal(clampPitch(12), 12);
});

test('computeDragOrbitAngles updates yaw and pitch from pointer deltas', () => {
  const next = computeDragOrbitAngles({ yaw: 10, pitch: 0 }, 40, -20, 0.5);
  assert.equal(next.yaw, 30);
  assert.equal(next.pitch, 7);
});

test('buildBlindDateClues never reveals title directly and emits three deterministic clues', () => {
  const parcel = buildBlindDateClues(SAMPLE_BOOK);
  assert.equal(parcel.clues.length, 3);
  assert.equal(parcel.priceInr, 399);
  assert.ok(!parcel.clues.join(' ').includes(SAMPLE_BOOK.title));
  assert.match(parcel.parcelTag, /^Wrapped Parcel No\. \d+$/);
});

test('computeBuyingSummary calculates subtotal and free COD delivery threshold accurately', () => {
  const single = computeBuyingSummary(399, 1);
  assert.equal(single.subtotalInr, 399);
  assert.equal(single.qualifiesFreeDelivery, false);
  assert.equal(single.amountToFreeDeliveryInr, 100);

  const pair = computeBuyingSummary(399, 2);
  assert.equal(pair.subtotalInr, 798);
  assert.equal(pair.qualifiesFreeDelivery, true);
  assert.equal(pair.amountToFreeDeliveryInr, 0);
});
