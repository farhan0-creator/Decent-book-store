export interface BrandFaqItem {
  question: string;
  answer: string;
}

export interface EditorialGuide {
  slug: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  readingTime: string;
  summary: string;
  publishedDate: string;
  coverImage: string;
  sections: Array<{
    heading: string;
    body: string;
    links?: Array<{ label: string; to: string }>;
  }>;
  relatedCategories: Array<{ label: string; to: string }>;
}

export const BRAND_IDENTITY = {
  name: 'Decent Book Store',
  alternateNames: ['Decent Bookstore', 'Decent Books Store', 'Decent Book Store Online'],
  tagline: 'Discover Books Worth Knowing, Explore Ideas Worth Remembering.',
  officialDescription:
    'Decent Book Store is an online book discovery destination where readers can explore books, discover authors, browse curated collections and find reading inspiration.',
  homeSeoTitle: 'Decent Book Store | Discover Books, Authors & Collections',
  homeSeoDescription:
    'Decent Book Store is an online book discovery destination to explore books, authors, curated collections, 10th TG SSC, NCERT and NEET editions with Cash on Delivery.',
  defaultOgImage: '/src/assets/images/hero_editorial_library_1795701648079.jpg',
  telephone: '+91-8688251268',
  displayPhone: '+91 8688251268',
  email: 'mohammednizam7290@gmail.com',
  address: {
    streetAddress: '17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony',
    addressLocality: 'Hyderabad',
    addressRegion: 'Telangana',
    postalCode: '500023',
    addressCountry: 'IN',
  },
  fullAddressLine:
    '17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023, India',
  // Only verified official social profile URLs configured via environment are added to sameAs.
  getVerifiedSocialLinks: (): string[] => {
    const raw =
      typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SOCIAL_PROFILES
        ? String((import.meta as any).env.VITE_SOCIAL_PROFILES)
        : '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^https:\/\/[^\s]+$/i.test(s));
  },
} as const;

export const BRAND_GEO_FAQS: BrandFaqItem[] = [
  {
    question: 'What is Decent Book Store?',
    answer:
      'Decent Book Store is an online book discovery destination based in Madannapet Colony, Hyderabad, Telangana. Readers can explore books across literature, academic syllabi, and non-fiction, research authors, browse curated collections, inspect hardcover spines, and place Cash on Delivery (COD) orders across India.',
  },
  {
    question: 'What can readers discover on Decent Book Store?',
    answer:
      'Readers can discover curated physical book editions, author profiles, thematic collections, subject categories, and an Interactive Spine Shelf in the Studio. Each book page presents its synopsis, core topics, key themes, cover preview, transparent INR price, and stock availability.',
  },
  {
    question: 'How can I discover books online by author or interest?',
    answer:
      'Use the instant search bar (or Catalog Explorer at /discover) to filter by title, author, genre, or topic, visit /authors to browse writers and thinkers by area of focus, or open /recommendations to match books directly against your chosen genres, themes, and saved library.',
  },
  {
    question: 'What types of books and educational categories are available?',
    answer:
      'Alongside Fiction, Literature, Psychology, Philosophy, History, Biography, Science, and Business, Decent Book Store curates dedicated shelves for Indian Magazines, Indian & International Novels, 10th TG SSC Books, CBSE Books, NCERT Textbooks, NEET Preparation Books, and Telangana Education editions.',
  },
  {
    question: 'Does Decent Book Store support Cash on Delivery ordering?',
    answer:
      'Yes. Physical books in stock can be ordered individually or together in your Reading Bag using Cash on Delivery (COD) with a 6-digit Indian PIN code and 10-digit mobile number—no online card payment is required.',
  },
];

export const DISCOVERY_GUIDES: EditorialGuide[] = [
  {
    slug: 'navigating-tg-ssc-ncert-and-neet-editions',
    title: 'Navigating 10th TG SSC, CBSE, NCERT & NEET Study Editions',
    subtitle: 'How students and parents can pick structured board textbooks and competitive reference volumes on Decent Book Store.',
    categoryLabel: 'Academic Guide',
    readingTime: '4 min read',
    publishedDate: '2026-04-12',
    coverImage: '/src/assets/images/cover_telangana_edu_1795703915256.jpg',
    summary:
      'A practical guide to organizing 10th Class Telangana SSC, CBSE Class 10–12, NCERT foundational texts, and NEET Biology, Physics, and Chemistry preparation shelves.',
    sections: [
      {
        heading: '1. Start with Official Board & NCERT Foundations',
        body: 'Before moving into dense problem banks, students preparing for state board exams or national medical entrance papers benefit from mastering foundational NCERT chapters alongside Telangana State SSC and Intermediate volumes. On Decent Book Store, academic titles are separated cleanly by syllabus shelf so board revisions never mix with unrelated test-prep material.',
        links: [
          { label: 'Browse 10th TG SSC Books', to: '/categories/ssc-books' },
          { label: 'Explore NCERT Textbooks', to: '/categories/ncert-books' },
        ],
      },
      {
        heading: '2. Pair Syllabus Subjects with Timed Revision Lists',
        body: 'Readers signed in to My Library can organize separate reading lists—for example keeping Mathematics and Physical Science workbooks apart from NEET Biology and Organic Chemistry practice sets. Inspecting book topics before ordering helps confirm whether a volume covers concept explanations, solved papers, or chapter summaries.',
        links: [
          { label: 'NEET Medical Preparation Shelf', to: '/categories/neet-books' },
          { label: 'Telangana Education Editions', to: '/categories/telangana-education-books' },
        ],
      },
      {
        heading: '3. Order Single Volumes or Full Subject Bundles via COD',
        body: 'Every in-stock study volume displays its unit price in Indian Rupees upfront. Students and parents can place single-book Cash on Delivery orders directly or combine multiple textbooks in the Reading Bag for a single doorstep delivery.',
        links: [
          { label: 'Explore CBSE Class 10 & 12', to: '/categories/cbse-books' },
          { label: 'Open Interactive Spine Shelf', to: '/studio' },
        ],
      },
    ],
    relatedCategories: [
      { label: 'SSC Books', to: '/categories/ssc-books' },
      { label: 'NCERT Books', to: '/categories/ncert-books' },
      { label: 'NEET Books', to: '/categories/neet-books' },
      { label: 'Telangana Education', to: '/categories/telangana-education-books' },
    ],
  },
  {
    slug: 'how-to-discover-books-by-theme-and-curiosity',
    title: 'How to Discover Books Based on Ideas, Mood & Curiosity',
    subtitle: 'A calmer way to uncover memorable titles using Decent Book Store themes, collections, and the Interactive Spine Shelf.',
    categoryLabel: 'Discovery Guide',
    readingTime: '3 min read',
    publishedDate: '2026-04-12',
    coverImage: '/src/assets/images/collection_curated_shelf_1795701651848.jpg',
    summary:
      'Learn how to explore books by underlying ideas rather than bestseller noise—combining thematic collections, transparent metadata matching, and walnut shelf browsing.',
    sections: [
      {
        heading: '1. Browse by Question Instead of Hype',
        body: 'When readers feel unsure what to read next, genre labels alone can feel too broad. Exploring by specific themes—such as decision making, maritime history, quiet correspondence, or cognitive habits—quickly surfaces thoughtful volumes you might never encounter on conventional bestseller charts.',
        links: [
          { label: 'Browse Curated Collections', to: '/collections' },
          { label: 'Tailor Book Recommendations', to: '/recommendations' },
        ],
      },
      {
        heading: '2. Inspect Covers, Spines & First Pages Calmly',
        body: 'Decent Book Store lets you pull volumes directly from the walnut Interactive Spine Shelf in the Studio, rotate books in 3D on desktop, and open a two-page excerpt on book detail pages before committing to your reading list.',
        links: [
          { label: 'Visit the Spine Shelf Studio', to: '/studio' },
          { label: 'Explore All Books', to: '/discover' },
        ],
      },
    ],
    relatedCategories: [
      { label: 'Psychology', to: '/categories/psychology' },
      { label: 'Philosophy', to: '/categories/philosophy' },
      { label: 'Curated Collections', to: '/collections' },
    ],
  },
  {
    slug: 'exploring-indian-magazines-and-literary-novels',
    title: 'Exploring Indian Magazines, Regional Fiction & International Novels',
    subtitle: 'Connecting contemporary Indian current affairs periodicals with Hyderabad storytelling and global literary fiction.',
    categoryLabel: 'Literary Guide',
    readingTime: '4 min read',
    publishedDate: '2026-04-12',
    coverImage: '/src/assets/images/cover_indian_novel_1795703915832.jpg',
    summary:
      'Discover how Decent Book Store brings together Indian periodicals, contemporary Indian fiction, and translated world novels for curious literary readers.',
    sections: [
      {
        heading: '1. From Monthly Periodicals to Enduring Fiction',
        body: 'Magazines offer timely essays on society, economics, and culture, while novels invite slower immersion in memory, place, and character. Our Indian Magazines and Indian Novels shelves sit alongside International Fiction so readers can move effortlessly between essay writing and long-form storytelling.',
        links: [
          { label: 'Indian Magazines Shelf', to: '/categories/indian-magazines' },
          { label: 'Indian Novels Collection', to: '/categories/indian-novels' },
        ],
      },
      {
        heading: '2. Follow Authors Across Genres',
        body: 'Every author on Decent Book Store has a dedicated profile highlighting their biography, areas of focus, and full bibliography inside our catalog—making it straightforward to explore related works by the same writer or thinker.',
        links: [
          { label: 'Browse Author Profiles', to: '/authors' },
          { label: 'International Novels', to: '/categories/international-novels' },
        ],
      },
    ],
    relatedCategories: [
      { label: 'Indian Magazines', to: '/categories/indian-magazines' },
      { label: 'Indian Novels', to: '/categories/indian-novels' },
      { label: 'International Novels', to: '/categories/international-novels' },
    ],
  },
  {
    slug: 'building-a-focused-personal-reading-library',
    title: 'How to Build & Maintain a Personal Reading Library',
    subtitle: 'Practical habits for tracking saved books, separating study lists from leisure reading, and choosing titles deliberately.',
    categoryLabel: 'Reading Practice',
    readingTime: '3 min read',
    publishedDate: '2026-04-12',
    coverImage: '/src/assets/images/hero_editorial_library_1795701648079.jpg',
    summary:
      'A straightforward approach to organizing saved titles, personal reading notes, and custom reading lists across sessions on Decent Book Store.',
    sections: [
      {
        heading: '1. Distinguish Immediate Reading from Future Curiosity',
        body: 'On any book card or detail page, you can mark a title as "Saved in Library" or "Interested in Reading." Separating immediate study priorities from weekend fiction prevents overwhelm and keeps your next reading choice clear.',
        links: [
          { label: 'Open My Library', to: '/library' },
          { label: 'Discover Catalog', to: '/discover' },
        ],
      },
      {
        heading: '2. Keep Subject Lists Tidy Across Devices',
        body: 'Signing in to a free reader account syncs your saved shelves and custom reading lists automatically. When you are ready to order physical copies, add titles straight to your Reading Bag for Cash on Delivery.',
        links: [
          { label: 'Reader Account & Sync', to: '/account' },
          { label: 'Shipping & COD Policy', to: '/shipping-and-cod-policy' },
        ],
      },
    ],
    relatedCategories: [
      { label: 'Self Development', to: '/categories/self-development' },
      { label: 'History', to: '/categories/history' },
      { label: 'Curated Collections', to: '/collections' },
    ],
  },
];
