import type { Book } from '../types';

export interface RecommendationInput {
  books: Book[];
  selectedGenres: string[];
  selectedTopics: string[];
  savedBookIds: number[];
  limit?: number;
}

export interface RecommendedBook {
  book: Book;
  score: number;
  reasons: string[];
}

/**
 * Transparent rule-based recommendation engine grounded strictly in book metadata.
 */
export function computeRecommendations(input: RecommendationInput): RecommendedBook[] {
  const { books, selectedGenres, selectedTopics, savedBookIds, limit = 8 } = input;
  const savedSet = new Set(savedBookIds);
  const genreSet = new Set(selectedGenres.map((g) => g.toLowerCase()));
  const topicSet = new Set(selectedTopics.map((t) => t.toLowerCase()));

  const savedBooks = books.filter((b) => savedSet.has(b.id));
  const savedGenres = new Set(savedBooks.map((b) => b.categorySlug.toLowerCase()));
  const savedTopics = new Set(
    savedBooks.flatMap((b) => [...b.topics, ...b.themes].map((t) => t.toLowerCase()))
  );

  const scored: RecommendedBook[] = [];

  for (const book of books) {
    if (!book.isPublished) continue;
    // Do not recommend already saved books when user has selections or saved items, unless pool is tiny
    if (savedSet.has(book.id)) continue;

    let score = 0;
    const reasons: string[] = [];

    const bookGenreSlug = book.categorySlug.toLowerCase();
    if (genreSet.has(bookGenreSlug)) {
      score += 5;
      reasons.push(`Matches selected category: ${book.categoryName}`);
    } else if (savedGenres.has(bookGenreSlug)) {
      score += 3;
      reasons.push(`Similar category to your saved books (${book.categoryName})`);
    }

    const bookTopics = [...book.topics, ...book.themes];
    const matchedSelectedTopics: string[] = [];
    const matchedSavedTopics: string[] = [];

    for (const topic of bookTopics) {
      const lower = topic.toLowerCase();
      if (topicSet.has(lower) && !matchedSelectedTopics.includes(topic)) {
        matchedSelectedTopics.push(topic);
      } else if (savedTopics.has(lower) && !matchedSavedTopics.includes(topic)) {
        matchedSavedTopics.push(topic);
      }
    }

    if (matchedSelectedTopics.length > 0) {
      score += matchedSelectedTopics.length * 4;
      reasons.push(`Covers topic${matchedSelectedTopics.length > 1 ? 's' : ''}: ${matchedSelectedTopics.slice(0, 2).join(', ')}`);
    }

    if (matchedSavedTopics.length > 0) {
      score += matchedSavedTopics.length * 2;
      reasons.push(`Shares theme with your library: ${matchedSavedTopics[0]}`);
    }

    // Gentle discovery tie-breaker when no preferences are selected yet
    if (genreSet.size === 0 && topicSet.size === 0 && savedSet.size === 0) {
      if (book.isFeatured) {
        score += 3;
        reasons.push('Curated editorial highlight');
      }
      if (book.isTrending) {
        score += 2;
        reasons.push('Frequently explored by readers');
      }
      if (reasons.length === 0) {
        score += 1;
        reasons.push(`Notable read in ${book.categoryName}`);
      }
    }

    if (score > 0) {
      scored.push({ book, score, reasons });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.book.viewCount - a.book.viewCount;
  });

  return scored.slice(0, limit);
}

export type SortMode = 'newest' | 'alphabetical' | 'popular' | 'price-asc' | 'price-desc';

export interface BookFilterOptions {
  query?: string;
  categorySlug?: string;
  topic?: string;
  featuredOnly?: boolean;
  sort?: SortMode;
}

export function filterAndSortBooks(books: Book[], opts: BookFilterOptions): Book[] {
  const q = (opts.query || '').trim().toLowerCase();
  const cat = (opts.categorySlug || '').trim().toLowerCase();
  const topic = (opts.topic || '').trim().toLowerCase();
  const sort = opts.sort || 'newest';

  const filtered = books.filter((book) => {
    if (!book.isPublished) return false;
    if (opts.featuredOnly && !book.isFeatured) return false;
    if (cat && cat !== 'all' && book.categorySlug.toLowerCase() !== cat) return false;
    if (topic && topic !== 'all') {
      const hasTopic = [...book.topics, ...book.themes].some((t) => t.toLowerCase() === topic);
      if (!hasTopic) return false;
    }
    if (q) {
      const haystack = [
        book.title,
        book.authorName,
        book.categoryName,
        book.description,
        ...book.topics,
        ...book.themes,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'alphabetical') {
      return a.title.localeCompare(b.title);
    }
    if (sort === 'popular') {
      return b.viewCount - a.viewCount;
    }
    if (sort === 'price-asc') {
      return a.priceInr - b.priceInr;
    }
    if (sort === 'price-desc') {
      return b.priceInr - a.priceInr;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export type CategoryTrack = 'all' | 'academic' | 'novels-magazines' | 'general';

const ACADEMIC_CATEGORY_SLUGS = new Set([
  'ssc-books',
  'cbse-books',
  'ncert-books',
  'neet-books',
  'telangana-education-books',
  'education',
]);

const NOVEL_MAGAZINE_SLUGS = new Set([
  'indian-magazines',
  'indian-novels',
  'international-novels',
  'fiction',
  'literature',
  'mystery',
]);

export function classifyCategoryTrack(slug: string): Exclude<CategoryTrack, 'all'> {
  const normalized = slug.trim().toLowerCase();
  if (ACADEMIC_CATEGORY_SLUGS.has(normalized)) return 'academic';
  if (NOVEL_MAGAZINE_SLUGS.has(normalized)) return 'novels-magazines';
  return 'general';
}

export function filterCategoriesByTrack<T extends { name: string; slug: string; description?: string }>(
  categories: T[],
  track: CategoryTrack,
  query = ''
): T[] {
  const q = query.trim().toLowerCase();
  return categories.filter((cat) => {
    if (track !== 'all' && classifyCategoryTrack(cat.slug) !== track) return false;
    if (!q) return true;
    return `${cat.name} ${cat.description || ''} ${cat.slug}`.toLowerCase().includes(q);
  });
}

export interface InstantSearchInput<
  TBook extends Book,
  TCategory extends { name: string; slug: string; description?: string; bookCount?: number },
  TAuthor extends { name: string; slug: string; expertise?: string[]; biography?: string }
> {
  books: TBook[];
  categories: TCategory[];
  authors: TAuthor[];
  query: string;
  limitBooks?: number;
  limitCategories?: number;
  limitAuthors?: number;
}

export function instantSearchCatalog<
  TBook extends Book,
  TCategory extends { name: string; slug: string; description?: string; bookCount?: number },
  TAuthor extends { name: string; slug: string; expertise?: string[]; biography?: string }
>(input: InstantSearchInput<TBook, TCategory, TAuthor>) {
  const q = input.query.trim().toLowerCase();
  const limitBooks = input.limitBooks ?? 6;
  const limitCategories = input.limitCategories ?? 4;
  const limitAuthors = input.limitAuthors ?? 4;

  if (!q) {
    const featured = input.books.filter((b) => b.isPublished && b.isFeatured).slice(0, limitBooks);
    return {
      books: featured.length > 0 ? featured : input.books.filter((b) => b.isPublished).slice(0, limitBooks),
      categories: input.categories.slice(0, limitCategories),
      authors: input.authors.slice(0, limitAuthors),
    };
  }

  const scoreMatch = (primary: string, secondary: string): number => {
    const p = primary.toLowerCase();
    const s = secondary.toLowerCase();
    if (p === q) return 100;
    if (p.startsWith(q)) return 80;
    if (p.includes(q)) return 60;
    if (s.includes(q)) return 30;
    return 0;
  };

  const matchedBooks = input.books
    .filter((b) => b.isPublished)
    .map((book) => ({
      book,
      score: scoreMatch(
        book.title,
        [book.authorName, book.categoryName, book.description, ...book.topics, ...book.themes].join(' ')
      ),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.book.viewCount - a.book.viewCount)
    .slice(0, limitBooks)
    .map((entry) => entry.book);

  const matchedCategories = input.categories
    .map((category) => ({
      category,
      score: scoreMatch(category.name, `${category.description || ''} ${category.slug}`),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limitCategories)
    .map((entry) => entry.category);

  const matchedAuthors = input.authors
    .map((author) => ({
      author,
      score: scoreMatch(author.name, `${(author.expertise || []).join(' ')} ${author.biography || ''}`),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limitAuthors)
    .map((entry) => entry.author);

  return {
    books: matchedBooks,
    categories: matchedCategories,
    authors: matchedAuthors,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isSafeAssetUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
