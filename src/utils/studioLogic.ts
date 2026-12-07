import type { Book } from '../types';

export type ShelfSortMode = 'board' | 'popular' | 'price-asc' | 'price-desc' | 'title';

export interface StudyPlanInput {
  books: Book[];
  selectedCategorySlugs: string[];
  examDays: number;
  dailyMinutes: number;
}

export interface StudyPlanResult {
  matchedBooks: Book[];
  totalPriceInr: number;
  estimatedPages: number;
  pagesPerDay: number;
  minutesPerBookWeekly: number;
  freeDeliveryEligible: boolean;
  amountToFreeDelivery: number;
  paceLabel: 'Relaxed' | 'Balanced' | 'Intensive';
}

export interface BookComparisonResult {
  priceDifferenceInr: number;
  cheaperBookId: number | null;
  sharedTopics: string[];
  uniqueTopicsA: string[];
  uniqueTopicsB: string[];
  sameCategory: boolean;
  sameAuthor: boolean;
}

export interface BookSpreadPage {
  pageNumber: number;
  heading: string;
  body: string;
  footnote: string;
}

const BOARD_PRIORITY: Record<string, number> = {
  'ssc-books': 1,
  'telangana-education-books': 2,
  'cbse-books': 3,
  'ncert-books': 4,
  'neet-books': 5,
  'indian-novels': 6,
  'indian-magazines': 7,
};

export function sortShelfBooks(books: Book[], sortMode: ShelfSortMode): Book[] {
  const list = books.filter((b) => b.isPublished);
  return [...list].sort((a, b) => {
    if (sortMode === 'price-asc') {
      return (a.priceInr || 399) - (b.priceInr || 399);
    }
    if (sortMode === 'price-desc') {
      return (b.priceInr || 399) - (a.priceInr || 399);
    }
    if (sortMode === 'popular') {
      return b.viewCount - a.viewCount;
    }
    if (sortMode === 'title') {
      return a.title.localeCompare(b.title);
    }
    const prioA = BOARD_PRIORITY[a.categorySlug] ?? 50;
    const prioB = BOARD_PRIORITY[b.categorySlug] ?? 50;
    if (prioA !== prioB) return prioA - prioB;
    return b.viewCount - a.viewCount;
  });
}

export function estimateBookPages(book: Book): number {
  const slug = book.categorySlug.toLowerCase();
  if (slug === 'indian-magazines') return 96;
  if (slug === 'ssc-books') return 220;
  if (slug === 'cbse-books') return 280;
  if (slug === 'ncert-books') return 310;
  if (slug === 'neet-books') return 460;
  return 260;
}

export function calculateStudyPlan(input: StudyPlanInput): StudyPlanResult {
  const safeDays = Math.max(7, Math.min(365, Math.round(input.examDays || 30)));
  const safeMinutes = Math.max(15, Math.min(360, Math.round(input.dailyMinutes || 45)));
  const slugSet = new Set(input.selectedCategorySlugs.map((s) => s.toLowerCase()));

  const matchedBooks = input.books
    .filter((b) => b.isPublished && (slugSet.size === 0 || slugSet.has(b.categorySlug.toLowerCase())))
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, 8);

  const totalPriceInr = matchedBooks.reduce((sum, b) => sum + (b.priceInr || 399), 0);
  const estimatedPages = matchedBooks.reduce((sum, b) => sum + estimateBookPages(b), 0);
  const pagesPerDay = matchedBooks.length > 0 ? Math.max(1, Math.ceil(estimatedPages / safeDays)) : 0;
  const minutesPerBookWeekly =
    matchedBooks.length > 0 ? Math.round((safeMinutes * 7) / matchedBooks.length) : 0;

  const freeDeliveryThreshold = 599;
  const freeDeliveryEligible = totalPriceInr >= freeDeliveryThreshold;
  const amountToFreeDelivery = Math.max(0, freeDeliveryThreshold - totalPriceInr);

  let paceLabel: 'Relaxed' | 'Balanced' | 'Intensive' = 'Balanced';
  if (pagesPerDay > 38) {
    paceLabel = 'Intensive';
  } else if (pagesPerDay <= 16) {
    paceLabel = 'Relaxed';
  }

  return {
    matchedBooks,
    totalPriceInr,
    estimatedPages,
    pagesPerDay,
    minutesPerBookWeekly,
    freeDeliveryEligible,
    amountToFreeDelivery,
    paceLabel,
  };
}

export function compareTwoBooks(bookA: Book, bookB: Book): BookComparisonResult {
  const priceA = bookA.priceInr || 399;
  const priceB = bookB.priceInr || 399;
  const priceDifferenceInr = Math.abs(priceA - priceB);
  const cheaperBookId = priceA === priceB ? null : priceA < priceB ? bookA.id : bookB.id;

  const topicsA = [...bookA.topics, ...bookA.themes];
  const topicsB = [...bookB.topics, ...bookB.themes];
  const setB = new Set(topicsB.map((t) => t.toLowerCase()));
  const setA = new Set(topicsA.map((t) => t.toLowerCase()));

  const sharedTopics = Array.from(
    new Set(topicsA.filter((t) => setB.has(t.toLowerCase())))
  );
  const uniqueTopicsA = Array.from(
    new Set(topicsA.filter((t) => !setB.has(t.toLowerCase())))
  );
  const uniqueTopicsB = Array.from(
    new Set(topicsB.filter((t) => !setA.has(t.toLowerCase())))
  );

  return {
    priceDifferenceInr,
    cheaperBookId,
    sharedTopics,
    uniqueTopicsA,
    uniqueTopicsB,
    sameCategory: bookA.categorySlug === bookB.categorySlug,
    sameAuthor: bookA.authorSlug === bookB.authorSlug,
  };
}

export function buildBookSpreadPages(book: Book): BookSpreadPage[] {
  const topicsText =
    book.topics.length > 0
      ? book.topics.join(' · ')
      : `${book.categoryName} foundations and curated themes`;
  const themesText =
    book.themes.length > 0
      ? book.themes.join(', ')
      : 'Focused conceptual mastery and structured reading';

  return [
    {
      pageNumber: 1,
      heading: 'Edition Synopsis',
      body: book.description,
      footnote: `${book.categoryName} · By ${book.authorName}`,
    },
    {
      pageNumber: 2,
      heading: 'Curator Overview',
      body: book.overview || book.description,
      footnote: book.publisher || 'Decent Book Store Curated Edition',
    },
    {
      pageNumber: 3,
      heading: 'Why Explore This Volume',
      body:
        book.whyExplore ||
        `Selected by Decent Book Store editors for readers exploring ${book.categoryName}. Key focus areas include ${topicsText}.`,
      footnote: `Themes: ${themesText}`,
    },
    {
      pageNumber: 4,
      heading: 'Reading & Study Notes',
      body: `Key syllabus & subject markers covered in this edition: ${topicsText}. Recommended pace: read one section carefully, jot down definitions in your study pad, and revisit summary points before exams or discussions.`,
      footnote: `${book.publicationInfo || 'Print Hardcover / Paperback'} · Cash on Delivery ₹${book.priceInr || 399}`,
    },
  ];
}

export interface BookSpineSpec {
  heightPx: number;
  widthPx: number;
  leanDeg: number;
  bandPattern: 'classic' | 'triple' | 'modern';
  textureKind: 'buckram' | 'leather' | 'matte';
  headbandColor: string;
  paperEdgeColor: string;
}

export function getBookSpineSpec(book: Book, index: number): BookSpineSpec {
  const heights = [236, 256, 224, 248, 264, 230, 242, 254];
  const widths = [46, 56, 48, 60, 50, 54, 44, 58];
  const patterns: Array<'classic' | 'triple' | 'modern'> = ['classic', 'triple', 'modern'];
  const textures: Array<'buckram' | 'leather' | 'matte'> = ['buckram', 'leather', 'matte'];

  const slug = book.categorySlug.toLowerCase();
  const extraThick = slug === 'neet-books' ? 8 : slug === 'ncert-books' ? 4 : slug === 'indian-magazines' ? -6 : 0;

  // Subtle realistic lean on occasional volumes without colliding with neighbors
  const leanDeg = index % 7 === 5 ? -2.2 : index % 9 === 3 ? 1.4 : 0;

  return {
    heightPx: heights[(book.id + index) % heights.length],
    widthPx: Math.max(40, widths[(book.id * 3 + index) % widths.length] + extraThick),
    leanDeg,
    bandPattern: patterns[(book.id + index) % patterns.length],
    textureKind: textures[(book.id + index) % textures.length],
    headbandColor: slug === 'neet-books' || slug === 'ssc-books' ? '#D7C39A' : '#B48A3E',
    paperEdgeColor: slug === 'indian-novels' ? '#EFE4CE' : '#F6F1E5',
  };
}

export function getSpinePalette(book: Book): { bg: string; text: string; accent: string } {
  const slug = book.categorySlug.toLowerCase();
  if (slug === 'ssc-books') return { bg: '#1F4E46', text: '#F8F6F1', accent: '#D7C39A' };
  if (slug === 'cbse-books') return { bg: '#213555', text: '#F8F6F1', accent: '#E5C687' };
  if (slug === 'ncert-books') return { bg: '#5C3A21', text: '#FAF6EE', accent: '#E4C580' };
  if (slug === 'neet-books') return { bg: '#4A2545', text: '#FAF6EE', accent: '#E8C594' };
  if (slug === 'telangana-education-books') return { bg: '#5A1E2E', text: '#FAF6EE', accent: '#E3B968' };
  if (slug === 'indian-novels') return { bg: '#3B4232', text: '#F8F6F1', accent: '#D8BD8A' };
  if (slug === 'indian-magazines') return { bg: '#7A3E1D', text: '#FAF6EE', accent: '#F2D29B' };
  const palettes = [
    { bg: '#243B35', text: '#F8F6F1', accent: '#D7C39A' },
    { bg: '#3C322A', text: '#FAF6EE', accent: '#DEC18D' },
    { bg: '#2B3A4A', text: '#F8F6F1', accent: '#D7C39A' },
    { bg: '#47312E', text: '#FAF6EE', accent: '#E4C580' },
  ];
  return palettes[book.id % palettes.length];
}
