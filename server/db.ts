import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const UPLOAD_DIR_PATH = UPLOADS_DIR;
export const BACKUPS_DIR_PATH = path.resolve(DATA_DIR, 'backups');
export const PRIMARY_ADMIN_EMAIL = 'mohammednizam7290@gmail.com';

export const DB_PATH = path.resolve(DATA_DIR, 'decent_bookstore.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA foreign_keys = ON;');

export function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction already aborted
    }
    throw err;
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    provider TEXT NOT NULL DEFAULT 'email' CHECK (provider IN ('email', 'google', 'apple')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    avatar_url TEXT NOT NULL DEFAULT '',
    preferences_json TEXT NOT NULL DEFAULT '{}',
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT
  );

  CREATE TABLE IF NOT EXISTS admin_allowlist (
    email TEXT PRIMARY KEY COLLATE NOCASE,
    added_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS auth_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'email',
    event_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('success', 'failure')),
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS authors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    biography TEXT NOT NULL DEFAULT '',
    portrait_url TEXT NOT NULL DEFAULT '',
    expertise_json TEXT NOT NULL DEFAULT '[]',
    verified_bio INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE RESTRICT,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    description TEXT NOT NULL DEFAULT '',
    overview TEXT NOT NULL DEFAULT '',
    why_explore TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    topics_json TEXT NOT NULL DEFAULT '[]',
    themes_json TEXT NOT NULL DEFAULT '[]',
    publication_info TEXT NOT NULL DEFAULT '',
    publisher TEXT NOT NULL DEFAULT '',
    is_verified_pub INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_trending INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS collection_books (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (collection_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS saved_books (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'interested')),
    note TEXT NOT NULL DEFAULT '',
    saved_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS reading_lists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reading_list_books (
    reading_list_id INTEGER NOT NULL REFERENCES reading_lists(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (reading_list_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
    subscribed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    target_type TEXT NOT NULL DEFAULT '',
    target_id INTEGER,
    target_label TEXT NOT NULL DEFAULT '',
    search_term TEXT NOT NULL DEFAULT '',
    path TEXT NOT NULL DEFAULT '/',
    session_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
    book_title TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price_inr INTEGER NOT NULL,
    total_amount_inr INTEGER NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'COD' CHECK (payment_method = 'COD'),
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    delivery_address TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'Telangana',
    pincode TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'dispatched', 'delivered', 'cancelled')),
    gmail_admin_status TEXT NOT NULL DEFAULT 'pending_gmail_dispatch',
    gmail_customer_status TEXT NOT NULL DEFAULT 'pending_gmail_dispatch',
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Safe idempotent column migrations on existing tables
const bookCols = db.prepare(`PRAGMA table_info(books)`).all() as { name: string }[];
if (!bookCols.some((c) => c.name === 'price_inr')) {
  db.exec(`ALTER TABLE books ADD COLUMN price_inr INTEGER NOT NULL DEFAULT 399;`);
}
if (!bookCols.some((c) => c.name === 'stock_count')) {
  db.exec(`ALTER TABLE books ADD COLUMN stock_count INTEGER NOT NULL DEFAULT 25;`);
}
if (!bookCols.some((c) => c.name === 'is_in_stock')) {
  db.exec(`ALTER TABLE books ADD COLUMN is_in_stock INTEGER NOT NULL DEFAULT 1;`);
}

const userCols = db.prepare(`PRAGMA table_info(users)`).all() as { name: string }[];
if (!userCols.some((c) => c.name === 'session_version')) {
  db.exec(`ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;`);
}

const orderCols = db.prepare(`PRAGMA table_info(orders)`).all() as { name: string }[];
if (!orderCols.some((c) => c.name === 'idempotency_key')) {
  db.exec(`ALTER TABLE orders ADD COLUMN idempotency_key TEXT;`);
}

// Query performance indexes (safe and idempotent)
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_books_published_cat ON books(is_published, category_id);
  CREATE INDEX IF NOT EXISTS idx_books_published_author ON books(is_published, author_id);
  CREATE INDEX IF NOT EXISTS idx_books_featured_trending ON books(is_published, is_featured, is_trending, view_count);
  CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_orders_book_id ON orders(book_id);
  CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key);
  CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at);
  CREATE INDEX IF NOT EXISTS idx_analytics_visitor_id ON analytics_events(visitor_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_analytics_target ON analytics_events(event_type, target_id, visitor_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events(created_at, email);
  CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id, used_at);
  CREATE INDEX IF NOT EXISTS idx_saved_books_book ON saved_books(book_id);
  CREATE INDEX IF NOT EXISTS idx_collection_books_book ON collection_books(book_id);
`);

// Strictly restrict administrator access exclusively to mohammednizam7290@gmail.com
db.prepare(`DELETE FROM admin_allowlist WHERE lower(email) != lower(?)`).run(PRIMARY_ADMIN_EMAIL);
db.prepare(`UPDATE users SET role = 'user' WHERE role = 'admin' AND lower(email) != lower(?)`).run(PRIMARY_ADMIN_EMAIL);
db.prepare(`INSERT OR IGNORE INTO admin_allowlist (email, added_by) VALUES (?, 'system')`).run(PRIMARY_ADMIN_EMAIL);

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function seedInitialData() {
  const categoryCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (categoryCount > 0) return;

  const categoriesSeed = [
    {
      name: 'Fiction',
      slug: 'fiction',
      description: 'Literary novels and narrative works exploring human memory, place, and imagination.',
      imageUrl: '/src/assets/images/cover_silent_cartography_1795701647868.jpg',
      order: 9,
    },
    {
      name: 'Psychology',
      slug: 'psychology',
      description: 'Studies of attention, cognitive architecture, perception, and human behavior.',
      imageUrl: '/src/assets/images/cover_architecture_of_mind_1795701648474.jpg',
      order: 10,
    },
    {
      name: 'Business',
      slug: 'business',
      description: 'Essays and monographs on capital stewardship, organizational craft, and strategy.',
      imageUrl: '/src/assets/images/cover_quiet_capital_1795701648554.jpg',
      order: 11,
    },
    {
      name: 'Philosophy',
      slug: 'philosophy',
      description: 'Timeless inquiries into ethics, stillness, civic responsibility, and meaning.',
      imageUrl: '/src/assets/images/cover_stoic_notebook_1795701650094.jpg',
      order: 12,
    },
    {
      name: 'Science',
      slug: 'science',
      description: 'Accessible examinations of natural systems, oceanography, and scientific history.',
      imageUrl: '/src/assets/images/cover_clockwork_ocean_1795701650589.jpg',
      order: 13,
    },
    {
      name: 'Technology',
      slug: 'technology',
      description: 'Thoughtful perspectives on computing, systems design, and craftsmanship.',
      imageUrl: '/src/assets/images/cover_pattern_makers_1795701651006.jpg',
      order: 14,
    },
    {
      name: 'Non-fiction',
      slug: 'non-fiction',
      description: 'Cultural criticism, epistolary essays, and reflective observations on everyday life.',
      imageUrl: '/src/assets/images/cover_letters_from_kyoto_1795701649434.jpg',
      order: 15,
    },
    {
      name: 'Mystery',
      slug: 'mystery',
      description: 'Atmospheric investigations and literary puzzles anchored in richly drawn settings.',
      imageUrl: '/src/assets/images/cover_glass_observatory_1795701651238.jpg',
      order: 16,
    },
    {
      name: 'History',
      slug: 'history',
      description: 'Archival narratives tracing trade routes, cities, and turning points.',
      imageUrl: '/src/assets/images/history_deccan_silk_1796134394384.jpg',
      order: 17,
    },
    {
      name: 'Biography',
      slug: 'biography',
      description: 'Portraits of scientists, thinkers, and builders who shaped modern ideas.',
      imageUrl: '/src/assets/images/bio_botanist_life_1796134396563.jpg',
      order: 18,
    },
    {
      name: 'Self-development',
      slug: 'self-development',
      description: 'Grounded frameworks for deliberate reading, habits, and creative focus.',
      imageUrl: '/src/assets/images/self_dev_deliberate_1796134447055.jpg',
      order: 19,
    },
    {
      name: 'Literature',
      slug: 'literature',
      description: 'Classic and contemporary prose celebrated for style, voice, and lasting resonance.',
      imageUrl: '/src/assets/images/lit_harbors_paper_1796134447411.jpg',
      order: 20,
    },
  ];

  const insertCat = db.prepare(
    `INSERT INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?)`
  );
  const catIds: Record<string, number> = {};
  for (const c of categoriesSeed) {
    const res = insertCat.run(c.name, c.slug, c.description, c.imageUrl, c.order);
    catIds[c.slug] = Number(res.lastInsertRowid);
  }

  const authorsSeed = [
    {
      name: 'Elena Rostova',
      slug: 'elena-rostova',
      biography: 'Sample author profile: Elena Rostova writes literary fiction centered on cartography, coastal towns, and intergenerational memory.',
      expertise: ['Literary Fiction', 'Historical Geography', 'Memory Studies'],
    },
    {
      name: 'Dr. Marcus Vance',
      slug: 'marcus-vance',
      biography: 'Sample author profile: Marcus Vance is a writer and researcher exploring human attention, spatial memory, and decision architecture.',
      expertise: ['Cognitive Psychology', 'Attention', 'Behavioral Science'],
    },
    {
      name: 'Claire Lindqvist',
      slug: 'claire-lindqvist',
      biography: 'Sample author profile: Claire Lindqvist examines long-horizon organizations, steady stewardship, and resilient business culture.',
      expertise: ['Organizational Strategy', 'Stewardship', 'Economics'],
    },
    {
      name: 'Kenji Takahashi',
      slug: 'kenji-takahashi',
      biography: 'Sample author profile: Kenji Takahashi is an essayist whose letters and notebooks reflect on craft, urban quietude, and seasonal observation.',
      expertise: ['Essays', 'Aesthetics', 'Cultural Criticism'],
    },
    {
      name: 'Dr. Soren Lindholm',
      slug: 'soren-lindholm',
      biography: 'Sample author profile: Soren Lindholm writes narrative science books tracing ocean currents, navigation instruments, and planetary rhythms.',
      expertise: ['Oceanography', 'History of Science', 'Earth Systems'],
    },
    {
      name: 'Julian Mercer',
      slug: 'julian-mercer',
      biography: 'Sample author profile: Julian Mercer curates and translates practical philosophical dialogues on ethics, clarity, and civic life.',
      expertise: ['Moral Philosophy', 'Classical Thought', 'Ethics'],
    },
    {
      name: 'Nadia Al-Mansoor',
      slug: 'nadia-al-mansoor',
      biography: 'Sample author profile: Nadia Al-Mansoor writes about software architecture, mathematical patterns, and human-centered engineering.',
      expertise: ['Systems Design', 'Computing History', 'Pattern Theory'],
    },
    {
      name: 'Arthur Pendelton',
      slug: 'arthur-pendelton',
      biography: 'Sample author profile: Arthur Pendelton crafts atmospheric mystery novels set in historic observatories, archives, and botanical houses.',
      expertise: ['Literary Mystery', 'Architectural Fiction', 'Plot Craft'],
    },
  ];

  const insertAuthor = db.prepare(
    `INSERT INTO authors (name, slug, biography, portrait_url, expertise_json, verified_bio) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const authorIds: Record<string, number> = {};
  for (const a of authorsSeed) {
    const res = insertAuthor.run(a.name, a.slug, a.biography, '', JSON.stringify(a.expertise), 0);
    authorIds[a.slug] = Number(res.lastInsertRowid);
  }

  const booksSeed = [
    {
      title: 'Silent Cartography',
      slug: 'silent-cartography',
      authorSlug: 'elena-rostova',
      categorySlug: 'fiction',
      description: 'An archival novel following a mapmaker who discovers unrecorded islands etched along the margins of nineteenth-century sea charts.',
      overview: 'Structured across three coastal voyages and a quiet winter in a harbor archive, Silent Cartography traces how maps both record physical coastlines and conceal personal histories.',
      whyExplore: 'Ideal for readers drawn to atmospheric, slow-burn literary fiction where setting and craft carry as much weight as plot.',
      coverUrl: '/src/assets/images/cover_silent_cartography_1795701647868.jpg',
      topics: ['Cartography', 'Memory', 'Maritime History'],
      themes: ['Belonging', 'Observation', 'Legacy'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 18,
    },
    {
      title: 'Architecture of the Mind',
      slug: 'architecture-of-the-mind',
      authorSlug: 'marcus-vance',
      categorySlug: 'psychology',
      description: 'A clear examination of how physical spaces, visual order, and deliberate pauses reshape human attention and deep thinking.',
      overview: 'Drawing from cognitive psychology experiments and architectural theory, this volume maps the subtle feedback loop between our surroundings and our mental habits.',
      whyExplore: 'Offers practical conceptual models for understanding why certain environments foster calm concentration while others fragment focus.',
      coverUrl: '/src/assets/images/cover_architecture_of_mind_1795701648474.jpg',
      topics: ['Attention', 'Cognition', 'Spatial Psychology'],
      themes: ['Focus', 'Perception', 'Mental Clarity'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 24,
    },
    {
      title: 'Quiet Capital',
      slug: 'quiet-capital',
      authorSlug: 'claire-lindqvist',
      categorySlug: 'business',
      description: 'Why enduring organizations prioritize patient compounding, transparent governance, and craft over short-term noise.',
      overview: 'Through case studies of family-owned ateliers, cooperative publishers, and engineering firms, Quiet Capital outlines principles for building resilient enterprises.',
      whyExplore: 'A refreshing counterpoint to hustle-driven business writing, emphasizing durability, trust, and measured decision-making.',
      coverUrl: '/src/assets/images/cover_quiet_capital_1795701648554.jpg',
      topics: ['Strategy', 'Stewardship', 'Organizational Design'],
      themes: ['Patience', 'Trust', 'Longevity'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 1,
      isTrending: 0,
      viewCount: 14,
    },
    {
      title: 'Letters from Kyoto',
      slug: 'letters-from-kyoto',
      authorSlug: 'kenji-takahashi',
      categorySlug: 'non-fiction',
      description: 'Collected seasonal dispatches observing tea houses, paper makers, neighborhood bookshops, and the art of unhurried daily rituals.',
      overview: 'Written over four seasons, these crisp letters study how small material choices—paper weight, wood grain, morning silence—anchor a thoughtful life.',
      whyExplore: 'Read this if you appreciate quiet essay collections that sharpen your attention to everyday craft and place.',
      coverUrl: '/src/assets/images/cover_letters_from_kyoto_1795701649434.jpg',
      topics: ['Essays', 'Craftsmanship', 'Daily Rituals'],
      themes: ['Simplicity', 'Presence', 'Culture'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 19,
    },
    {
      title: 'The Clockwork Ocean',
      slug: 'the-clockwork-ocean',
      authorSlug: 'soren-lindholm',
      categorySlug: 'science',
      description: 'The fascinating story of how brass astrolabes, tidal gauges, and deep-sea drifters revealed the hidden circulatory system of Earth’s oceans.',
      overview: 'Connecting maritime history with modern climate science, The Clockwork Ocean explains currents, thermohaline circulation, and measurement ingenuity.',
      whyExplore: 'Bridges vivid historical storytelling with accessible scientific explanation for curious general readers.',
      coverUrl: '/src/assets/images/cover_clockwork_ocean_1795701650589.jpg',
      topics: ['Oceanography', 'Navigation', 'Earth Science'],
      themes: ['Curiosity', 'Discovery', 'Interconnection'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 16,
    },
    {
      title: 'The Stoic Notebook',
      slug: 'the-stoic-notebook',
      authorSlug: 'julian-mercer',
      categorySlug: 'philosophy',
      description: 'A structured companion to classical practical philosophy, pairing concise meditations with prompts on judgment, duty, and equanimity.',
      overview: 'Rather than treating philosophy as abstract theory, this volume examines how ancient thinkers kept personal notebooks to test their ideas in daily life.',
      whyExplore: 'Useful for anyone seeking grounded, timeless reflections on emotional steadiness and ethical clarity.',
      coverUrl: '/src/assets/images/cover_stoic_notebook_1795701650094.jpg',
      topics: ['Ethics', 'Stoicism', 'Reflection'],
      themes: ['Resilience', 'Clarity', 'Self-Knowledge'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 21,
    },
    {
      title: 'Pattern Makers',
      slug: 'pattern-makers',
      authorSlug: 'nadia-al-mansoor',
      categorySlug: 'technology',
      description: 'How weavers, typographers, and systems engineers invented the visual and logical grammars behind modern computation.',
      overview: 'Tracing a line from Jacquard looms and Swiss grid typography to distributed software, Pattern Makers illuminates the shared craft of structured thought.',
      whyExplore: 'Essential reading for designers, engineers, and curious thinkers interested in the human ideas behind technical systems.',
      coverUrl: '/src/assets/images/cover_pattern_makers_1795701651006.jpg',
      topics: ['Systems Design', 'Computing History', 'Typography'],
      themes: ['Order', 'Creativity', 'Structure'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 1,
      isTrending: 0,
      viewCount: 15,
    },
    {
      title: 'The Glass Observatory',
      slug: 'the-glass-observatory',
      authorSlug: 'arthur-pendelton',
      categorySlug: 'mystery',
      description: 'When a rare botanical ledger vanishes from a locked Victorian conservatory, an archivist uncovers a century-old correspondence hidden in its margins.',
      overview: 'Set over one foggy autumn week in a university town, this literary mystery relies on careful deduction, forgotten letters, and atmospheric detail.',
      whyExplore: 'A gripping yet unhurried mystery for readers who love bookish puzzles, libraries, and architectural settings.',
      coverUrl: '/src/assets/images/cover_glass_observatory_1795701651238.jpg',
      topics: ['Archives', 'Literary Mystery', 'Botany'],
      themes: ['Secrecy', 'Truth', 'Obsession'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 17,
    },
    {
      title: 'Notes on Deliberate Reading',
      slug: 'notes-on-deliberate-reading',
      authorSlug: 'marcus-vance',
      categorySlug: 'self-development',
      description: 'Practical methods for retaining what you read, connecting ideas across disciplines, and building a personal commonplace library.',
      overview: 'Instead of speed-reading tricks, Dr. Vance examines marginalia, synthesis notebooks, and slow thematic reading across decades.',
      whyExplore: 'Transforms passive reading into an active, lifelong dialogue with books and ideas.',
      coverUrl: '/src/assets/images/self_dev_deliberate_1796134447055.jpg',
      topics: ['Reading Habits', 'Memory', 'Synthesis'],
      themes: ['Learning', 'Attention', 'Curiosity'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 11,
    },
    {
      title: 'Harbors of Paper',
      slug: 'harbors-of-paper',
      authorSlug: 'elena-rostova',
      categorySlug: 'literature',
      description: 'Interlinked stories of translators, typesetters, and lighthouse keepers connected by a single coastal printing press.',
      overview: 'Celebrating the tactile life of printed words, Harbors of Paper explores how books travel across borders and generations.',
      whyExplore: 'A warm, lyrical companion to Silent Cartography for readers who cherish stories about books themselves.',
      coverUrl: '/src/assets/images/lit_harbors_paper_1796134447411.jpg',
      topics: ['Publishing', 'Translation', 'Short Fiction'],
      themes: ['Connection', 'Craft', 'Language'],
      publicationInfo: 'Sample catalog entry — original editorial showcase edition',
      publisher: 'Decent Editions (Sample)',
      isVerifiedPub: 0,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 9,
    },
  ];

  const insertBook = db.prepare(`
    INSERT INTO books (
      title, slug, author_id, category_id, description, overview, why_explore,
      cover_url, topics_json, themes_json, publication_info, publisher,
      is_verified_pub, is_featured, is_trending, is_published, view_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const bookIds: Record<string, number> = {};
  for (const b of booksSeed) {
    const res = insertBook.run(
      b.title,
      b.slug,
      authorIds[b.authorSlug],
      catIds[b.categorySlug],
      b.description,
      b.overview,
      b.whyExplore,
      b.coverUrl,
      JSON.stringify(b.topics),
      JSON.stringify(b.themes),
      b.publicationInfo,
      b.publisher,
      b.isVerifiedPub,
      b.isFeatured,
      b.isTrending,
      b.viewCount
    );
    bookIds[b.slug] = Number(res.lastInsertRowid);
  }

  const collectionsSeed = [
    {
      name: 'Books That Change Perspectives',
      slug: 'books-that-change-perspectives',
      description: 'Thought-provoking works across psychology, philosophy, and science that gently reframe how we see the everyday world.',
      coverUrl: '/src/assets/images/collection_curated_shelf_1795701651848.jpg',
      isFeatured: 1,
      order: 1,
      books: ['architecture-of-the-mind', 'the-stoic-notebook', 'the-clockwork-ocean'],
    },
    {
      name: 'Essential Business Reads',
      slug: 'essential-business-reads',
      description: 'Measured, enduring perspectives on stewardship, systems thinking, and patient craftsmanship.',
      coverUrl: '/src/assets/images/cover_quiet_capital_1795701648554.jpg',
      isFeatured: 1,
      order: 2,
      books: ['quiet-capital', 'pattern-makers', 'notes-on-deliberate-reading'],
    },
    {
      name: 'Stories Worth Discovering',
      slug: 'stories-worth-discovering',
      description: 'Atmospheric fiction and literary mysteries anchored by memorable places, archives, and prose.',
      coverUrl: '/src/assets/images/cover_glass_observatory_1795701651238.jpg',
      isFeatured: 1,
      order: 3,
      books: ['silent-cartography', 'the-glass-observatory', 'harbors-of-paper'],
    },
    {
      name: 'Books for Curious Minds',
      slug: 'books-for-curious-minds',
      description: 'An interdisciplinary shelf spanning oceans, notebooks, systems, and seasonal letters.',
      coverUrl: '/src/assets/images/hero_editorial_library_1795701648079.jpg',
      isFeatured: 1,
      order: 4,
      books: ['letters-from-kyoto', 'the-clockwork-ocean', 'pattern-makers', 'architecture-of-the-mind'],
    },
  ];

  const insertCollection = db.prepare(`
    INSERT INTO collections (name, slug, description, cover_url, is_featured, is_published, display_order)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);
  const insertColBook = db.prepare(`
    INSERT INTO collection_books (collection_id, book_id, sort_order) VALUES (?, ?, ?)
  `);

  for (const col of collectionsSeed) {
    const res = insertCollection.run(col.name, col.slug, col.description, col.coverUrl, col.isFeatured, col.order);
    const colId = Number(res.lastInsertRowid);
    col.books.forEach((bSlug, idx) => {
      if (bookIds[bSlug]) {
        insertColBook.run(colId, bookIds[bSlug], idx + 1);
      }
    });
  }

  const defaultSettings = {
    heroHeadline: 'Every Great Read Begins With Discovery.',
    heroDescription: 'Explore books, discover remarkable authors and find ideas that inspire your curiosity.',
    heroImageUrl: '/src/assets/images/hero_editorial_library_1795701648079.jpg',
    promoBannerText: 'Curated Seasonal Library — Explore Books Worth Knowing.',
    promoBannerEnabled: false,
    showFeaturedSection: true,
    showCategoriesSection: true,
    showRecentSection: true,
    showTrendingSection: true,
    showAuthorsSection: true,
    showCollectionsSection: true,
    showRecommendationsSection: true,
    showNewsletterSection: true,
  };

  db.prepare(`INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('homepage', ?)`).run(
    JSON.stringify(defaultSettings)
  );
}

function ensureExpandedCatalogData() {
  const expandedCategories = [
    {
      name: 'SSC Books',
      slug: 'ssc-books',
      description: 'Telangana 10th SSC Class 10 textbooks across Biology, Physics, Maths, Social Studies, English, Telugu & Hindi, plus SSC exam guides.',
      imageUrl: '/assets/aistudio/91n2uReIDQL._AC_UF1000_1000_QL80__6fa97dec.jpg',
      order: 1,
    },
    {
      name: 'CBSE Books',
      slug: 'cbse-books',
      description: 'CBSE board textbooks and sample papers across Physics, Chemistry, Mathematics, Biology, English Core, and Class 10 Science & Social Science.',
      imageUrl: '/src/assets/images/cbse_physics_12_1796134016129.jpg',
      order: 2,
    },
    {
      name: 'NCERT Books',
      slug: 'ncert-books',
      description: 'Core NCERT Class IX–XII textbooks across Biology, Physics, Chemistry, Mathematics, Indian Polity & History.',
      imageUrl: '/src/assets/images/ncert_biology_xi_xii_1796134019925.jpg',
      order: 3,
    },
    {
      name: 'NEET Books',
      slug: 'neet-books',
      description: 'Focused NEET UG medical entrance books for Biology, Physics, Chemistry, and 36-year solved previous papers.',
      imageUrl: '/src/assets/images/neet_biology_prep_1796134037870.jpg',
      order: 4,
    },
    {
      name: 'Telangana Education Books',
      slug: 'telangana-education-books',
      description: 'Telangana State Board (SCERT), TS Intermediate, TS EAMCET, and TSPSC Telangana history & culture study books.',
      imageUrl: '/src/assets/images/cover_telangana_edu_1795703915256.jpg',
      order: 5,
    },
    {
      name: 'Indian Magazines',
      slug: 'indian-magazines',
      description: 'Curated Indian literary quarterlies, current affairs periodicals, culture journals, and competitive monthly digests.',
      imageUrl: '/src/assets/images/cover_indian_magazines_1795703915147.jpg',
      order: 6,
    },
    {
      name: 'Indian Novels',
      slug: 'indian-novels',
      description: 'Contemporary and classic Indian novels celebrating regional voices, cities, and intergenerational storytelling.',
      imageUrl: '/src/assets/images/cover_indian_novel_1795703915832.jpg',
      order: 7,
    },
    {
      name: 'International Novels',
      slug: 'international-novels',
      description: 'Acclaimed international genre novels, mysteries, and literary works from voices across the globe.',
      imageUrl: '/src/assets/images/intl_novel_meridian_1796134375029.jpg',
      order: 8,
    },
  ];

  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?)`
  );
  for (const c of expandedCategories) {
    insertCat.run(c.name, c.slug, c.description, c.imageUrl, c.order);
  }

  // Ensure the featured academic, Indian, and magazine categories appear at the very top of Categories
  const priorityFlag = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'category_top_order_v1'`).get();
  if (!priorityFlag) {
    const updateCatOrder = db.prepare(`UPDATE categories SET display_order = ? WHERE slug = ?`);
    const topOrders: Array<[number, string]> = [
      [1, 'ssc-books'],
      [2, 'cbse-books'],
      [3, 'ncert-books'],
      [4, 'neet-books'],
      [5, 'telangana-education-books'],
      [6, 'indian-magazines'],
      [7, 'indian-novels'],
      [8, 'international-novels'],
      [9, 'fiction'],
      [10, 'psychology'],
      [11, 'business'],
      [12, 'philosophy'],
      [13, 'science'],
      [14, 'technology'],
      [15, 'non-fiction'],
      [16, 'mystery'],
      [17, 'history'],
      [18, 'biography'],
      [19, 'self-development'],
      [20, 'literature'],
    ];
    for (const [order, slug] of topOrders) {
      updateCatOrder.run(order, slug);
    }
    db.prepare(`INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('category_top_order_v1', '"applied"')`).run();
  }

  const expandedAuthors = [
    {
      name: 'Ananya Rao',
      slug: 'ananya-rao',
      biography: 'Contemporary Indian novelist writing richly textured stories rooted in Deccan architecture, memory, and modern Indian cities.',
      expertise: ['Indian Novels', 'Cultural Fiction', 'Deccan Heritage'],
    },
    {
      name: 'Navakara Editorial Board',
      slug: 'navakara-editorial',
      biography: 'Independent Indian periodical collective publishing long-form cultural essays, regional translations, and current affairs digests.',
      expertise: ['Indian Magazines', 'Journalism', 'Literary Criticism'],
    },
    {
      name: 'Prof. Arvind Deshmukh',
      slug: 'arvind-deshmukh',
      biography: 'Senior science educator specializing in NCERT, CBSE, and NEET conceptual foundations for Biology, Physics, and Chemistry.',
      expertise: ['NCERT', 'CBSE', 'NEET Preparation'],
    },
    {
      name: 'Dr. Kavitha Reddy',
      slug: 'kavitha-reddy',
      biography: 'Telangana curriculum scholar and historian authoring SCERT-aligned study guides, Telangana heritage volumes, and TSPSC companions.',
      expertise: ['Telangana Education', 'TSPSC', 'Regional History'],
    },
    {
      name: 'Rohan Kulkarni',
      slug: 'rohan-kulkarni',
      biography: 'Competitive exam mentor authoring structured SSC quantitative aptitude, reasoning, and general awareness manuals.',
      expertise: ['SSC Exams', 'Quantitative Aptitude', 'Logical Reasoning'],
    },
    {
      name: 'Mateo Alvarez',
      slug: 'mateo-alvarez',
      biography: 'International novelist whose atmospheric genre works blend historical intrigue, travel, and quiet human drama.',
      expertise: ['International Novels', 'World Literature', 'Genre Fiction'],
    },
    {
      name: 'SCERT Telangana',
      slug: 'scert-telangana',
      biography: 'State Council of Educational Research and Training, Government of Telangana, Hyderabad — official curriculum authors for Class 10 SSC textbooks across Science, Mathematics, Social Studies, and Languages.',
      expertise: ['Telangana 10th SSC', 'SCERT Curriculum', 'Board Textbooks'],
    },
    {
      name: 'Dr. Arun K. Reddy',
      slug: 'arun-k-reddy',
      biography: 'Historian of the Deccan and maritime trade routes tracing overland textile networks, Golconda heritage, and Indian Ocean voyages.',
      expertise: ['Deccan History', 'Maritime Trade', 'Archival Studies'],
    },
    {
      name: 'Eleanor J. Reed',
      slug: 'eleanor-j-reed',
      biography: 'Biographer and historian of science chronicling botanists, astronomers, and field researchers.',
      expertise: ['Scientific Biography', 'Botany History', 'Natural Philosophy'],
    },
  ];

  // Refresh SSC Books category description & cover once to highlight TG 10th SSC subjects
  const sscMetaFlag = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'ssc_tg_10th_meta_v1'`).get();
  if (!sscMetaFlag) {
    db.prepare(`UPDATE categories SET description = ?, image_url = ? WHERE slug = 'ssc-books'`).run(
      'Telangana 10th SSC Class 10 textbooks across Biology, Physics, Maths, Social Studies, English, Telugu & Hindi, plus SSC exam guides.',
      '/assets/aistudio/91n2uReIDQL._AC_UF1000_1000_QL80__6fa97dec.jpg'
    );
    db.prepare(`INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('ssc_tg_10th_meta_v1', '"applied"')`).run();
  }

  const insertAuthor = db.prepare(
    `INSERT OR IGNORE INTO authors (name, slug, biography, portrait_url, expertise_json, verified_bio) VALUES (?, ?, ?, '', ?, 0)`
  );
  for (const a of expandedAuthors) {
    insertAuthor.run(a.name, a.slug, a.biography, JSON.stringify(a.expertise));
  }

  const getCatId = (slug: string) =>
    (db.prepare(`SELECT id FROM categories WHERE slug = ?`).get(slug) as { id: number } | undefined)?.id;
  const getAuthorId = (slug: string) =>
    (db.prepare(`SELECT id FROM authors WHERE slug = ?`).get(slug) as { id: number } | undefined)?.id;

  const expandedBooks = [
    {
      title: 'Navakara Literary & Culture Magazine (Issue 9)',
      slug: 'navakara-literary-culture-magazine',
      authorSlug: 'navakara-editorial',
      categorySlug: 'indian-magazines',
      description: 'Quarterly Indian print magazine featuring conversations with regional novelists, craft profiles, Tamil poetry translations, and cultural essays.',
      overview: 'Curated in Hyderabad and Bengaluru, Issue 9 brings together long-form essays on Indian bookshops, handloom craft, and contemporary literature.',
      whyExplore: 'An engaging window into India’s vibrant literary and cultural periodicals in one thoughtful print edition.',
      coverUrl: '/src/assets/images/cover_indian_magazines_1795703915147.jpg',
      topics: ['Indian Periodicals', 'Culture', 'Literary Essays'],
      themes: ['Heritage', 'Dialogue', 'Regional Voices'],
      publisher: 'Navakara Press India',
      priceInr: 249,
      isFeatured: 1,
      isTrending: 1,
    },
    {
      title: 'Deccan Chronicle of Ideas — Monthly Digest',
      slug: 'deccan-chronicle-of-ideas-magazine',
      authorSlug: 'navakara-editorial',
      categorySlug: 'indian-magazines',
      description: 'Monthly Indian current affairs, policy, economy, and science magazine tailored for curious readers and civil service aspirants.',
      overview: 'Synthesizes national policy debates, science milestones, and literary reviews into clear monthly briefings.',
      whyExplore: 'Ideal monthly reading for staying informed on Indian arts, governance, and competitive exam awareness.',
      coverUrl: '/src/assets/images/cover_indian_magazines_1795703915147.jpg',
      topics: ['Current Affairs', 'Indian Magazines', 'Public Policy'],
      themes: ['Insight', 'Civic Awareness', 'Analysis'],
      publisher: 'Navakara Press India',
      priceInr: 299,
      isFeatured: 0,
      isTrending: 1,
    },
    {
      title: 'The Lotus and the Arch',
      slug: 'the-lotus-and-the-arch',
      authorSlug: 'ananya-rao',
      categorySlug: 'indian-novels',
      description: 'A luminous Indian novel tracing three generations of architects and calligraphers across Old Hyderabad, Jaipur, and coastal Kerala.',
      overview: 'Through forgotten family blueprints and letters tucked inside sandstone courtyards, The Lotus and the Arch weaves modern Indian life with timeless craft.',
      whyExplore: 'Celebrated for lyrical prose and a deeply evocative portrait of contemporary Indian heritage.',
      coverUrl: '/src/assets/images/cover_indian_novel_1795703915832.jpg',
      topics: ['Indian Fiction', 'Architecture', 'Family Saga'],
      themes: ['Heritage', 'Identity', 'Resilience'],
      publisher: 'Deccan Literary House',
      priceInr: 449,
      isFeatured: 1,
      isTrending: 1,
    },
    {
      title: 'Monsoon Over Charminar',
      slug: 'monsoon-over-charminar',
      authorSlug: 'ananya-rao',
      categorySlug: 'indian-novels',
      description: 'Set in Hyderabad’s historic bazaar lanes, a young bookseller discovers a century-old Urdu and Telugu poetry manuscript during the monsoon.',
      overview: 'An intimate story of friendship, tea stalls, rare bookstores, and the enduring soul of Hyderabad.',
      whyExplore: 'A heartfelt Indian novel brimming with local warmth, wit, and literary mystery.',
      coverUrl: '/src/assets/images/cover_indian_novel_1795703915832.jpg',
      topics: ['Hyderabad', 'Indian Novels', 'Bookshops'],
      themes: ['Community', 'Friendship', 'Memory'],
      publisher: 'Deccan Literary House',
      priceInr: 399,
      isFeatured: 0,
      isTrending: 0,
    },
    {
      title: 'The Glass Meridian',
      slug: 'the-glass-meridian',
      authorSlug: 'mateo-alvarez',
      categorySlug: 'international-novels',
      description: 'An acclaimed international mystery-drama spanning Lisbon, Buenos Aires, and Kyoto in search of an astronomer’s lost star catalog.',
      overview: 'Blends international literary suspense with poignant reflections on exile, curiosity, and shared skies.',
      whyExplore: 'A gripping global novel for readers who enjoy cross-continental storytelling and atmospheric suspense.',
      coverUrl: '/src/assets/images/cover_glass_observatory_1795701651238.jpg',
      topics: ['World Literature', 'Genre Fiction', 'Mystery'],
      themes: ['Discovery', 'Travel', 'Destiny'],
      publisher: 'Meridian International',
      priceInr: 499,
      isFeatured: 0,
      isTrending: 1,
    },
    {
      title: 'SSC Quantitative Aptitude & Reasoning Masterguide',
      slug: 'ssc-quantitative-aptitude-masterguide',
      authorSlug: 'rohan-kulkarni',
      categorySlug: 'ssc-books',
      description: 'Complete SSC CGL, CHSL, and MTS preparation manual with step-by-step arithmetic, advanced maths shortcuts, and solved previous papers.',
      overview: 'Structured around Tier-I and Tier-II exam blueprints with timed drills, error-reduction strategies, and 2,500+ graded problems.',
      whyExplore: 'Designed to build speed and conceptual accuracy for SSC aspirants across India.',
      coverUrl: '/src/assets/images/cover_academic_ncert_neet_1795703915850.jpg',
      topics: ['SSC CGL', 'Quantitative Aptitude', 'Reasoning'],
      themes: ['Exam Readiness', 'Speed', 'Practice'],
      publisher: 'Sankalp Academic Press',
      priceInr: 425,
      isFeatured: 0,
      isTrending: 0,
    },
    {
      title: 'SSC General Awareness & Indian Polity Compendium',
      slug: 'ssc-general-awareness-compendium',
      authorSlug: 'rohan-kulkarni',
      categorySlug: 'ssc-books',
      description: 'Concise topic-wise revision book covering Indian Constitution, History, Geography, Economics, and Static GK for SSC examinations.',
      overview: 'Includes summary tables, constitutional amendments, and chapter-end recall quizzes aligned with recent SSC papers.',
      whyExplore: 'Turns vast general studies syllabi into high-retention revision capsules.',
      coverUrl: '/src/assets/images/cover_academic_ncert_neet_1795703915850.jpg',
      topics: ['Indian Polity', 'General Knowledge', 'SSC Prep'],
      themes: ['Clarity', 'Retention', 'Revision'],
      publisher: 'Sankalp Academic Press',
      priceInr: 380,
      isFeatured: 0,
      isTrending: 0,
    },
    {
      title: 'CBSE Class 12 Integrated Science & Sample Papers',
      slug: 'cbse-class-12-integrated-science',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'cbse-books',
      description: 'Comprehensive CBSE Class 12 Physics, Chemistry, and Biology board guide with case-based questions, marking schemes, and full mock papers.',
      overview: 'Strictly aligned with latest CBSE competency-based board guidelines, offering worked derivations and chapter summaries.',
      whyExplore: 'Essential CBSE board companion for mastering conceptual and application-style exam questions.',
      coverUrl: '/src/assets/images/cover_academic_ncert_neet_1795703915850.jpg',
      topics: ['CBSE Class 12', 'Board Exams', 'Science'],
      themes: ['Mastery', 'Structured Prep', 'Clarity'],
      publisher: 'Vidya Academic Editions',
      priceInr: 495,
      isFeatured: 0,
      isTrending: 1,
    },
    {
      title: 'NCERT Integrated Science Foundation (Class XI & XII)',
      slug: 'ncert-science-foundation-xi-xii',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'ncert-books',
      description: 'Core NCERT Class XI & XII Biology, Chemistry, and Physics companion explaining every textbook diagram, derivation, and exemplar exercise.',
      overview: 'Built directly around official NCERT chapters so students master foundational concepts for boards and competitive exams alike.',
      whyExplore: 'The trusted NCERT bedrock for school excellence, NEET, and competitive entrance exams.',
      coverUrl: '/src/assets/images/cover_academic_ncert_neet_1795703915850.jpg',
      topics: ['NCERT', 'Biology', 'Physics & Chemistry'],
      themes: ['Foundations', 'Precision', 'Concept Clarity'],
      publisher: 'Vidya Academic Editions',
      priceInr: 520,
      isFeatured: 1,
      isTrending: 1,
    },
    {
      title: 'NEET Objective Biology & NCERT Line-by-Line Prep',
      slug: 'neet-objective-biology-prep',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'neet-books',
      description: 'Targeted NEET UG Biology book transforming every NCERT Class 11 & 12 chapter into assertion-reason, statement, and diagram-based MCQs.',
      overview: 'Includes chapter-wise weightage analysis, Botany & Zoology drills, and full-length 720-mark NEET practice sets.',
      whyExplore: 'Helps medical aspirants lock in 340+ Biology scores through rigorous NCERT-aligned practice.',
      coverUrl: '/src/assets/images/cover_academic_ncert_neet_1795703915850.jpg',
      topics: ['NEET UG', 'Biology MCQs', 'Medical Entrance'],
      themes: ['Accuracy', 'Discipline', 'Recall'],
      publisher: 'Vidya Academic Editions',
      priceInr: 599,
      isFeatured: 0,
      isTrending: 1,
    },
    {
      title: 'Telangana Heritage, State History & Education Compendium',
      slug: 'telangana-heritage-state-history',
      authorSlug: 'kavitha-reddy',
      categorySlug: 'telangana-education-books',
      description: 'Comprehensive guide to Telangana history, Kakatiya & Qutb Shahi heritage, geography, economy, and statehood movement for SCERT & TSPSC exams.',
      overview: 'Covers Telangana’s 33 districts, irrigation projects, folk culture, literature, and state government schemes in clear structured units.',
      whyExplore: 'An essential reference for Telangana State Board students, TSPSC Group 1/2/3/4 aspirants, and educators.',
      coverUrl: '/src/assets/images/cover_telangana_edu_1795703915256.jpg',
      topics: ['Telangana History', 'TSPSC', 'SCERT Telangana'],
      themes: ['Telangana Heritage', 'Education', 'State Studies'],
      publisher: 'Hyderabad Academic Press',
      priceInr: 360,
      isFeatured: 1,
      isTrending: 1,
    },
    {
      title: 'Telangana Intermediate & TS EAMCET MPC Companion',
      slug: 'telangana-intermediate-eamcet-companion',
      authorSlug: 'kavitha-reddy',
      categorySlug: 'telangana-education-books',
      description: 'TSBIE Intermediate 1st & 2nd Year Mathematics, Physics, and Chemistry guide paired with TS EAMCET objective question banks.',
      overview: 'Bridges Telangana State Board IPE theory answers with fast-track TS EAMCET problem solving.',
      whyExplore: 'Tailored specifically for Telangana Intermediate students preparing for board distinctions and EAMCET ranks.',
      coverUrl: '/src/assets/images/cover_telangana_edu_1795703915256.jpg',
      topics: ['TSBIE Inter', 'TS EAMCET', 'Telangana Education'],
      themes: ['Problem Solving', 'Board Success', 'Engineering Prep'],
      publisher: 'Hyderabad Academic Press',
      priceInr: 440,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 12,
    },
    {
      title: 'Biology — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-biology',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Official Telangana Government Class 10 SSC Biology textbook covering Nutrition, Respiration, Transportation, Excretion, Coordination, Reproduction, and Environment.',
      overview: 'Published by the Government of Telangana, Hyderabad (SCERT) for Class 10 SSC students with labeled anatomical diagrams, activities, and board exam exercises.',
      whyExplore: 'Essential Class 10 Telangana SSC Biology volume for mastering life processes, human physiology, genetics, and board examination diagrams.',
      coverUrl: '/assets/aistudio/91n2uReIDQL._AC_UF1000_1000_QL80__6fa97dec.jpg',
      topics: ['Biology', '10th TG SSC', 'Telangana SCERT', 'Life Sciences'],
      themes: ['Human Physiology', 'Botany', 'Genetics & Ecology'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 145,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 28,
    },
    {
      title: 'Physical Science (Physics & Chemistry) — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-physical-science',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC Physical Science textbook covering Refraction of Light, Human Eye, Electric Current, Electromagnetism, Chemical Equations, Acids & Bases, and Carbon Compounds.',
      overview: 'Complete SCERT Telangana Class 10 Physics and Chemistry curriculum featuring ray diagrams, circuit experiments, and balanced chemical reactions.',
      whyExplore: 'Core Telangana Class 10 SSC textbook for building strong foundations in optics, electricity, metallurgy, and organic chemistry.',
      coverUrl: '/src/assets/images/ssc_tg_physics_10_1796133855419.jpg',
      topics: ['Physics', 'Chemistry', 'Physical Science', '10th TG SSC'],
      themes: ['Optics', 'Electricity', 'Chemical Reactions'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 160,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 27,
    },
    {
      title: 'Mathematics — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-mathematics',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC Mathematics textbook covering Real Numbers, Polynomials, Quadratic Equations, Similar Triangles, Trigonometry, Mensuration, Coordinate Geometry, and Probability.',
      overview: 'Structured SCERT Telangana Class 10 Mathematics edition with step-by-step proofs, visual graphs, and graded SSC board problem sets.',
      whyExplore: 'Indispensable Class 10 Telangana SSC Mathematics volume for mastering geometry proofs, trigonometry identities, and algebra.',
      coverUrl: '/src/assets/images/ssc_tg_maths_10_1796133855081.jpg',
      topics: ['Mathematics', '10th TG SSC', 'Trigonometry', 'Geometry'],
      themes: ['Algebra', 'Coordinate Geometry', 'Mensuration'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 175,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 26,
    },
    {
      title: 'Social Studies — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-social-studies',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC Social Studies textbook covering Indian Relief & Climate, Water Resources, World Wars, National Movement, Indian Constitution, and Telangana Statehood Movement.',
      overview: 'Integrates Geography, Economics, History, and Civics with India & Telangana maps, data tables, and primary source readings for Class 10 SSC.',
      whyExplore: 'Essential Class 10 Telangana SSC guide for understanding geography, contemporary history, democratic governance, and Telangana’s social journey.',
      coverUrl: '/src/assets/images/ssc_tg_social_10_1796133855814.jpg',
      topics: ['Social Studies', '10th TG SSC', 'Geography & History', 'Civics'],
      themes: ['India & Telangana', 'Constitution', 'Modern History'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 165,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 25,
    },
    {
      title: 'English — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-english',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC English Reader featuring inspiring prose units, classic poetry, drama, reading comprehension, and creative writing exercises.',
      overview: 'Designed by SCERT Telangana to strengthen reading fluency, grammar accuracy, vocabulary, and analytical discourse for SSC Class 10 examinations.',
      whyExplore: 'Combines engaging biographies, literary excerpts, and practical writing tasks for Class 10 Telangana SSC students.',
      coverUrl: '/src/assets/images/ssc_tg_english_10_1796133857674.jpg',
      topics: ['English', '10th TG SSC', 'Literature & Grammar', 'Writing Skills'],
      themes: ['Reading Comprehension', 'Communication', 'Prose & Poetry'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 135,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 24,
    },
    {
      title: 'Telugu (First Language) — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-telugu',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC Telugu textbook featuring classical and modern Telugu poetry, essays, Telangana cultural heritage lessons, and grammar.',
      overview: 'Curated by SCERT Telangana to celebrate Telugu literary traditions, regional idioms, comprehension, and composition skills for Class 10 SSC.',
      whyExplore: 'Richly curated Class 10 Telangana SSC Telugu reader connecting classical verse with Telangana’s cultural legacy.',
      coverUrl: '/src/assets/images/ssc_tg_telugu_10_1796133858112.jpg',
      topics: ['Telugu', '10th TG SSC', 'Telangana Heritage', 'Poetry & Prose'],
      themes: ['Language Craft', 'Cultural Roots', 'Grammar'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 130,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 23,
    },
    {
      title: 'Hindi (Second Language) — Class 10 (Telangana SSC)',
      slug: 'tg-ssc-10th-hindi',
      authorSlug: 'scert-telangana',
      categorySlug: 'ssc-books',
      description: 'Telangana Government Class 10 SSC Hindi Second Language textbook covering prose stories, lyrical poems, comprehension passages, letter writing, and grammar.',
      overview: 'Official SCERT Telangana Class 10 Hindi curriculum structured to build reading confidence, vocabulary, and board-exam composition mastery.',
      whyExplore: 'Complete Class 10 Telangana SSC Hindi companion with clear chapter glossaries and practice exercises.',
      coverUrl: '/src/assets/images/ssc_tg_hindi_10_1796133858626.jpg',
      topics: ['Hindi', '10th TG SSC', 'Second Language', 'Grammar & Composition'],
      themes: ['Literature', 'Expression', 'Board Exam Prep'],
      publisher: 'Government of Telangana, Hyderabad',
      priceInr: 130,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 22,
    },
    // CBSE Subject Books
    {
      title: 'CBSE Physics — Class 12 (Board & Sample Papers)',
      slug: 'cbse-class-12-physics',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'cbse-books',
      description: 'Complete CBSE Class 12 Physics textbook guide covering Electrostatics, Current Electricity, Magnetism, Optics, Dual Nature of Radiation, and Semiconductors.',
      overview: 'Includes chapter-wise NCERT solutions, ray & circuit derivations, assertion-reason drills, and 10 CBSE board sample papers.',
      whyExplore: 'Designed for scoring 95+ in CBSE Class 12 Physics with crystal-clear numericals and visual diagrams.',
      coverUrl: '/src/assets/images/cbse_physics_12_1796134016129.jpg',
      topics: ['CBSE Physics', 'Class 12', 'Optics & Electromagnetism', 'Sample Papers'],
      themes: ['Board Mastery', 'Derivations', 'Conceptual Physics'],
      publisher: 'Board Essentials Publishing House',
      priceInr: 485,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 27,
    },
    {
      title: 'CBSE Chemistry — Class 12 (Board & Sample Papers)',
      slug: 'cbse-class-12-chemistry',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'cbse-books',
      description: 'Comprehensive CBSE Class 12 Chemistry volume covering Solutions, Electrochemistry, Chemical Kinetics, Coordination Compounds, Aldehydes, Amines, and Biomolecules.',
      overview: 'Pairs named organic reactions, crystal-field diagrams, and practical viva notes with previous years’ CBSE board solutions.',
      whyExplore: 'An essential CBSE Class 12 Chemistry reference for mastering equations, mechanisms, and competency questions.',
      coverUrl: '/src/assets/images/cbse_chemistry_12_1796134016203.jpg',
      topics: ['CBSE Chemistry', 'Class 12', 'Organic Chemistry', 'Electrochemistry'],
      themes: ['Mechanisms', 'Practicals', 'Exam Readiness'],
      publisher: 'Educational Publishers Delhi',
      priceInr: 475,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 25,
    },
    {
      title: 'CBSE Mathematics — Class 12 (Board & Sample Papers)',
      slug: 'cbse-class-12-mathematics',
      authorSlug: 'rohan-kulkarni',
      categorySlug: 'cbse-books',
      description: 'Structured CBSE Class 12 Mathematics board guide covering Matrices, Determinants, Continuity, Integral Calculus, Differential Equations, 3D Vectors, and Probability.',
      overview: 'Features step-by-step solved NCERT examples, case-study problems, and CBSE marking-scheme sample papers.',
      whyExplore: 'Ideal for building speed and accuracy across high-weightage Calculus and Vector Algebra units.',
      coverUrl: '/src/assets/images/cbse_maths_12_1796134018182.jpg',
      topics: ['CBSE Mathematics', 'Class 12', 'Integral Calculus', 'Matrices & Vectors'],
      themes: ['Problem Solving', 'Calculus', 'Board Prep'],
      publisher: 'Vibrant Educators Publishers',
      priceInr: 510,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 24,
    },
    {
      title: 'CBSE Biology — Class 12 (Board & Sample Papers)',
      slug: 'cbse-class-12-biology',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'cbse-books',
      description: 'Complete CBSE Class 12 Biology board guide covering Reproduction, Molecular Inheritance, Human Health, Biotechnology, and Biodiversity Conservation.',
      overview: 'Packed with labeled anatomical diagrams, pedigree charts, and NCERT-aligned case-based board questions.',
      whyExplore: 'Pairs clean biological illustrations with structured long-answer board templates for Class 12.',
      coverUrl: '/src/assets/images/cbse_biology_12_1796134017414.jpg',
      topics: ['CBSE Biology', 'Class 12', 'Genetics & Biotechnology', 'Ecology'],
      themes: ['Life Sciences', 'Diagrams', 'Board Excellence'],
      publisher: 'Vidya Academic Editions',
      priceInr: 460,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 23,
    },
    {
      title: 'CBSE English Core — Class 12 (Flamingo & Vistas)',
      slug: 'cbse-class-12-english-core',
      authorSlug: 'ananya-rao',
      categorySlug: 'cbse-books',
      description: 'Complete CBSE Class 12 English Core companion covering Flamingo prose & poetry, Vistas supplementary chapters, unseen passages, and formal writing tasks.',
      overview: 'Includes chapter summaries, poetic devices, character sketches, and model notice, invitation, letter, and report formats.',
      whyExplore: 'Everything a Class 12 CBSE student needs for literature interpretation and scoring full marks in writing skills.',
      coverUrl: '/src/assets/images/cbse_english_12_1796134017842.jpg',
      topics: ['CBSE English', 'Class 12', 'Flamingo & Vistas', 'Writing Skills'],
      themes: ['Literature', 'Comprehension', 'Expression'],
      publisher: 'Prabhat Educational Publications',
      priceInr: 365,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 21,
    },
    {
      title: 'CBSE Class 10 Master Question Bank (Science, Social & Maths)',
      slug: 'cbse-class-10-master-question-bank',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'cbse-books',
      description: 'All-in-one CBSE Class 10 board preparation book covering Science, Mathematics, and Social Science with topic-wise questions and solved sample papers.',
      overview: 'Built around CBSE’s latest competency-based assessment pattern including MCQs, map work, and case-based problems.',
      whyExplore: 'A complete Class 10 CBSE revision kit uniting core board subjects under one structured guide.',
      coverUrl: '/src/assets/images/cbse_class10_foundation_1796134019464.jpg',
      topics: ['CBSE Class 10', 'Science & Maths', 'Social Science', 'Question Bank'],
      themes: ['Foundations', 'Board Exams', 'Revision'],
      publisher: 'Vidya Academic Editions',
      priceInr: 490,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 22,
    },
    // NCERT Subject Books
    {
      title: 'NCERT Biology — Class XI & XII Core Textbook',
      slug: 'ncert-biology-class-11-12',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'ncert-books',
      description: 'Essential NCERT Biology Class 11 & 12 textbook companion covering Plant & Animal Kingdoms, Cell Biology, Plant Physiology, Human Anatomy, Genetics, and Ecology.',
      overview: 'Explains every NCERT diagram, table, and summary box line-by-line for Class 11–12 boards and NEET medical entrance preparation.',
      whyExplore: 'The single most important biology foundation text for school students and medical aspirants across India.',
      coverUrl: '/src/assets/images/ncert_biology_xi_xii_1796134019925.jpg',
      topics: ['NCERT Biology', 'Class 11 & 12', 'Cell & Genetics', 'Ecology'],
      themes: ['Core Concepts', 'Diagrams', 'NEET Foundation'],
      publisher: 'NCERT Curriculum Editions',
      priceInr: 420,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 28,
    },
    {
      title: 'NCERT Physics — Class XI & XII (Part I & II)',
      slug: 'ncert-physics-class-11-12',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'ncert-books',
      description: 'Core NCERT Physics Class 11 & 12 textbook edition covering Laws of Motion, Gravitation, Thermodynamics, Oscillations, Electromagnetism, Wave Optics, and Atoms.',
      overview: 'Presents clear conceptual derivations, planetary motion models, interference patterns, and exemplar exercise walkthroughs.',
      whyExplore: 'Builds rock-solid physics intuition for CBSE boards, JEE, and NEET alike.',
      coverUrl: '/src/assets/images/ncert_physics_xi_xii_1796134020128.jpg',
      topics: ['NCERT Physics', 'Class 11 & 12', 'Mechanics & Optics', 'Atomic Physics'],
      themes: ['Derivations', 'Scientific Laws', 'Precision'],
      publisher: 'NCERT Curriculum Editions',
      priceInr: 440,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 26,
    },
    {
      title: 'NCERT Chemistry — Class XI & XII (Part I & II)',
      slug: 'ncert-chemistry-class-11-12',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'ncert-books',
      description: 'Core NCERT Chemistry Class 11 & 12 textbook covering Atomic Structure, Periodic Trends, Chemical Bonding, Thermodynamics, Electrochemistry, and Organic Synthesis.',
      overview: 'Includes periodic block summaries, electrochemical cell diagrams, reaction pathways, and in-text NCERT solved examples.',
      whyExplore: 'Indispensable for mastering Inorganic, Organic, and Physical Chemistry directly from the NCERT syllabus.',
      coverUrl: '/src/assets/images/ncert_chemistry_xi_xii_1796134035865.jpg',
      topics: ['NCERT Chemistry', 'Class 11 & 12', 'Periodic Table', 'Organic & Physical'],
      themes: ['Molecular Craft', 'Equilibrium', 'Foundations'],
      publisher: 'NCERT Curriculum Editions',
      priceInr: 430,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 25,
    },
    {
      title: 'NCERT Mathematics — Class XI & XII Core Textbook',
      slug: 'ncert-mathematics-class-11-12',
      authorSlug: 'rohan-kulkarni',
      categorySlug: 'ncert-books',
      description: 'Core NCERT Mathematics Class 11 & 12 volume covering Sets, Trigonometry, Conic Sections, Limits & Derivatives, Integrals, Differential Equations, and 3D Geometry.',
      overview: 'Features clean geometric proofs, parabola/hyperbola curve illustrations, and miscellaneous NCERT exemplar problems.',
      whyExplore: 'Ideal for students seeking deep mathematical rigor for Class 11–12 boards and engineering entrances.',
      coverUrl: '/src/assets/images/ncert_maths_xi_xii_1796134036199.jpg',
      topics: ['NCERT Mathematics', 'Class 11 & 12', 'Calculus', 'Conic Sections'],
      themes: ['Proofs', 'Analytical Geometry', 'Clarity'],
      publisher: 'NCERT Curriculum Editions',
      priceInr: 410,
      isFeatured: 0,
      isTrending: 0,
      viewCount: 24,
    },
    {
      title: 'NCERT Indian Polity & History (Class IX–XII Compendium)',
      slug: 'ncert-indian-polity-history-ix-xii',
      authorSlug: 'kavitha-reddy',
      categorySlug: 'ncert-books',
      description: 'Integrated NCERT Social Science & Humanities volume covering the Indian Constitution, Fundamental Rights, Parliament, Ancient Heritage, and Modern Indian History.',
      overview: 'Synthesizes NCERT Class 9 to 12 Political Science and History books into structured timelines, maps, and constitutional articles.',
      whyExplore: 'Widely trusted by CBSE Humanities students as well as UPSC, SSC, and TSPSC civil service aspirants.',
      coverUrl: '/src/assets/images/ncert_social_polity_1796134037117.jpg',
      topics: ['NCERT Polity', 'Indian History', 'Constitution', 'Class IX-XII'],
      themes: ['Democracy', 'Heritage', 'Civic Literacy'],
      publisher: 'NCERT Curriculum Editions',
      priceInr: 395,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 23,
    },
    // NEET Subject Books
    {
      title: 'NEET Objective Physics — Formula Bank & 3,500+ MCQs',
      slug: 'neet-objective-physics-prep',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'neet-books',
      description: 'Focused NEET UG Physics preparation manual featuring NCERT-aligned theory snapshots, rapid formula charts, Mechanics, Wave Optics, and Nuclear Physics MCQs.',
      overview: 'Breaks down tricky NEET numericals into 60-second solution patterns with assertion-reason and previous-year medical questions.',
      whyExplore: 'Built specifically to help NEET aspirants boost their Physics accuracy and speed under timed exam conditions.',
      coverUrl: '/src/assets/images/neet_physics_prep_1796134038838.jpg',
      topics: ['NEET Physics', 'Formula Bank', 'Mechanics & Optics', 'Medical Entrance'],
      themes: ['Speed & Accuracy', 'Problem Solving', 'NCERT Aligned'],
      publisher: 'Edutech Publications',
      priceInr: 560,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 26,
    },
    {
      title: 'NEET Objective Chemistry — Organic, Inorganic & Physical',
      slug: 'neet-objective-chemistry-prep',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'neet-books',
      description: 'Complete NEET UG Chemistry guide uniting Organic reaction mechanisms, Inorganic NCERT block exceptions, and Physical Chemistry numerical drills.',
      overview: 'Covers every NCERT Class 11 & 12 Chemistry chapter with mechanism flowcharts, trend tables, and 4,000+ graded MCQs.',
      whyExplore: 'An all-in-one NEET Chemistry rank booster grounded strictly in the latest NTA and NCERT syllabus.',
      coverUrl: '/src/assets/images/neet_chemistry_prep_1796134039653.jpg',
      topics: ['NEET Chemistry', 'Organic Mechanisms', 'Inorganic & Physical', 'Medical Entrance'],
      themes: ['Reaction Mastery', 'Concept Precision', 'Practice'],
      publisher: 'Vidya Prakashan',
      priceInr: 575,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 25,
    },
    {
      title: 'NEET 36-Year Solved Papers & 20 Mock Tests (PCB)',
      slug: 'neet-36-year-solved-papers-mock-tests',
      authorSlug: 'arvind-deshmukh',
      categorySlug: 'neet-books',
      description: 'Complete Physics, Chemistry, and Biology (PCB) archive featuring 36 years of chapter-wise NEET/AIPMT solved papers plus 20 OMR-ready full mock tests.',
      overview: 'Provides detailed step-by-step explanations, NTA syllabus mapping, and error-free answer keys for final-month revision.',
      whyExplore: 'Essential test-practice companion to benchmark your 720-mark NEET UG readiness before exam day.',
      coverUrl: '/src/assets/images/neet_solved_papers_1796134039953.jpg',
      topics: ['NEET PYQs', 'Mock Tests', 'Physics Chemistry Biology', 'NTA Syllabus'],
      themes: ['Exam Simulation', 'Rank Booster', 'Time Management'],
      publisher: 'Eduhub Publications',
      priceInr: 625,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 27,
    },
    // Telangana Education Additional Subjects
    {
      title: 'TSPSC Group 1 & 2 General Studies & Telangana Movement',
      slug: 'tg-tspsc-group-1-2-general-studies',
      authorSlug: 'kavitha-reddy',
      categorySlug: 'telangana-education-books',
      description: 'Complete TSPSC Group 1, Group 2, Group 3 & 4 Prelims and Mains manual covering Telangana History, Statehood Movement, Polity, Economy, and Geography.',
      overview: 'Organizes Telangana state schemes, Kakatiya & Asaf Jahi history, and constitutional polity into structured high-yield chapters.',
      whyExplore: 'Essential for TSPSC competitive exam aspirants across Telangana.',
      coverUrl: '/src/assets/images/tg_tspsc_gs_book_1796134371507.jpg',
      topics: ['TSPSC Group 1 & 2', 'Telangana Movement', 'Telangana Economy'],
      themes: ['State Services', 'Polity', 'History'],
      publisher: 'Hyderabad Academic Press',
      priceInr: 480,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 25,
    },
    {
      title: 'Telangana Intermediate BiPC (Botany, Zoology & TS EAMCET)',
      slug: 'tg-intermediate-bipc-medical-guide',
      authorSlug: 'kavitha-reddy',
      categorySlug: 'telangana-education-books',
      description: 'TSBIE Intermediate 1st & 2nd Year Botany, Zoology, Physics, and Chemistry guide tailored for IPE Board Exams and TS EAMCET Medical entrance.',
      overview: 'Pairs TSBIE syllabus notes and practical diagrams with solved TS EAMCET objective question sets.',
      whyExplore: 'Dedicated BiPC companion for Telangana Intermediate students.',
      coverUrl: '/src/assets/images/tg_inter_bipc_book_1796134372410.jpg',
      topics: ['TSBIE BiPC', 'Botany & Zoology', 'TS EAMCET'],
      themes: ['Telangana Inter', 'Medical Prep', 'Board Mastery'],
      publisher: 'Hyderabad Academic Press',
      priceInr: 455,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 22,
    },
    // International Novels
    {
      title: 'Winter in Lisbon',
      slug: 'winter-in-lisbon',
      authorSlug: 'mateo-alvarez',
      categorySlug: 'international-novels',
      description: 'On the rain-slick tram hills of Lisbon, a retiring bookbinder and a jazz pianist uncover an unpublished correspondence from 1954.',
      overview: 'An atmospheric international novel of memory, music, and quiet second chances set against Atlantic winter light.',
      whyExplore: 'Evocative literary fiction for readers who love European cities, music, and slow character drama.',
      coverUrl: '/src/assets/images/intl_novel_lisbon_1796134375872.jpg',
      topics: ['International Fiction', 'Lisbon', 'Music & Memory'],
      themes: ['Belonging', 'Second Chances', 'Travel'],
      publisher: 'Meridian International',
      priceInr: 465,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 21,
    },
    // History
    {
      title: 'Silk Roads of the Deccan',
      slug: 'silk-roads-of-the-deccan',
      authorSlug: 'arun-k-reddy',
      categorySlug: 'history',
      description: 'An archival history tracing medieval textile corridors, Golconda diamond routes, Bidar metalwork, and Warangal trade cities across the Deccan plateau.',
      overview: 'Brings together Persian, Telugu, and European merchant records to reconstruct five centuries of inland commerce and urban craft.',
      whyExplore: 'Illuminates the deep regional and global connections forged across Hyderabad and the Deccan.',
      coverUrl: '/src/assets/images/history_deccan_silk_1796134394384.jpg',
      topics: ['Deccan History', 'Trade Routes', 'Golconda & Warangal'],
      themes: ['Commerce', 'Heritage', 'Archival History'],
      publisher: 'Deccan Historical Society',
      priceInr: 540,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 24,
    },
    {
      title: 'Empires of the Monsoon Sea',
      slug: 'empires-of-the-monsoon-sea',
      authorSlug: 'arun-k-reddy',
      categorySlug: 'history',
      description: 'How seasonal monsoon winds connected coastal ports from Surat, Goa, and Calicut to Muscat, Aden, and Zanzibar across a thousand years of maritime trade.',
      overview: 'A sweeping maritime history of navigators, shipwrights, spice guilds, and cosmopolitan port cities.',
      whyExplore: 'Captivating historical storytelling grounded in navigational charts and merchant chronicles.',
      coverUrl: '/src/assets/images/history_maritime_charts_1796134395735.jpg',
      topics: ['Maritime History', 'Indian Ocean', 'Navigation'],
      themes: ['Exchange', 'Exploration', 'Empires'],
      publisher: 'Deccan Historical Society',
      priceInr: 525,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 20,
    },
    // Biography
    {
      title: 'The Botanist’s Journal: A Life of Inquiry',
      slug: 'the-botanists-journal',
      authorSlug: 'eleanor-j-reed',
      categorySlug: 'biography',
      description: 'An intimate biography of pioneering plant geneticists and field naturalists who cataloged biodiversity across continents with brass microscopes and pressed herbaria.',
      overview: 'Draws on field notebooks, letters, and botanical illustrations to reveal the patience behind lifelong scientific discovery.',
      whyExplore: 'Inspiring biographical portrait of curiosity, fieldwork, and scientific perseverance.',
      coverUrl: '/src/assets/images/bio_botanist_life_1796134396563.jpg',
      topics: ['Scientific Biography', 'Botany', 'Natural History'],
      themes: ['Curiosity', 'Perseverance', 'Discovery'],
      publisher: 'Editorial Lives Press',
      priceInr: 450,
      isFeatured: 1,
      isTrending: 1,
      viewCount: 22,
    },
    {
      title: 'Architects of Modern Science',
      slug: 'architects-of-modern-science',
      authorSlug: 'eleanor-j-reed',
      categorySlug: 'biography',
      description: 'Interlinked biographical portraits of the physicists, astronomers, and experimentalists whose notebooks reshaped our understanding of light, motion, and matter.',
      overview: 'Explores both the breakthroughs and the human doubts recorded inside historic observatory and laboratory journals.',
      whyExplore: 'A vivid narrative bridge between personal biography and the history of scientific ideas.',
      coverUrl: '/src/assets/images/bio_modern_science_1796134475975.jpg',
      topics: ['Science Biography', 'Astronomy', 'Physics History'],
      themes: ['Genius & Craft', 'Inquiry', 'Legacy'],
      publisher: 'Editorial Lives Press',
      priceInr: 495,
      isFeatured: 0,
      isTrending: 1,
      viewCount: 21,
    },
  ];

  const insertBook = db.prepare(`
    INSERT OR IGNORE INTO books (
      title, slug, author_id, category_id, description, overview, why_explore,
      cover_url, topics_json, themes_json, publication_info, publisher,
      is_verified_pub, is_featured, is_trending, is_published, view_count, price_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Curated catalog edition — Cash on Delivery available', ?, 1, ?, ?, 1, ?, ?)
  `);

  for (const b of expandedBooks) {
    const aId = getAuthorId(b.authorSlug);
    const cId = getCatId(b.categorySlug);
    if (aId && cId) {
      insertBook.run(
        b.title,
        b.slug,
        aId,
        cId,
        b.description,
        b.overview,
        b.whyExplore,
        b.coverUrl,
        JSON.stringify(b.topics),
        JSON.stringify(b.themes),
        b.publisher,
        b.isFeatured,
        b.isTrending,
        (b as any).viewCount ?? 12,
        b.priceInr
      );
    }
  }

  // Upgrade covers & category metadata once for CBSE, NCERT, and NEET
  const cbseNcertNeetFlag = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'cbse_ncert_neet_covers_v1'`).get();
  if (!cbseNcertNeetFlag) {
    db.prepare(`UPDATE categories SET description = ?, image_url = ? WHERE slug = 'cbse-books'`).run(
      'CBSE board textbooks and sample papers across Physics, Chemistry, Mathematics, Biology, English Core, and Class 10 Science & Social Science.',
      '/src/assets/images/cbse_physics_12_1796134016129.jpg'
    );
    db.prepare(`UPDATE categories SET description = ?, image_url = ? WHERE slug = 'ncert-books'`).run(
      'Core NCERT Class IX–XII textbooks across Biology, Physics, Chemistry, Mathematics, Indian Polity & History.',
      '/src/assets/images/ncert_biology_xi_xii_1796134019925.jpg'
    );
    db.prepare(`UPDATE categories SET description = ?, image_url = ? WHERE slug = 'neet-books'`).run(
      'Focused NEET UG medical entrance books for Biology, Physics, Chemistry, and 36-year solved previous papers.',
      '/src/assets/images/neet_biology_prep_1796134037870.jpg'
    );
    db.prepare(`UPDATE books SET cover_url = ? WHERE slug = 'cbse-class-12-integrated-science'`).run(
      '/src/assets/images/cbse_class10_foundation_1796134019464.jpg'
    );
    db.prepare(`UPDATE books SET cover_url = ? WHERE slug = 'ncert-science-foundation-xi-xii'`).run(
      '/src/assets/images/ncert_physics_xi_xii_1796134020128.jpg'
    );
    db.prepare(`UPDATE books SET cover_url = ? WHERE slug = 'neet-objective-biology-prep'`).run(
      '/src/assets/images/neet_biology_prep_1796134037870.jpg'
    );
    db.prepare(`INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('cbse_ncert_neet_covers_v1', '"applied"')`).run();
  }

  // Upgrade remaining category thumbnails and duplicate book covers once so no category looks generic
  const allCatsCoversFlag = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'all_categories_unique_covers_v1'`).get();
  if (!allCatsCoversFlag) {
    const catImgUpdates: Array<[string, string]> = [
      ['international-novels', '/src/assets/images/intl_novel_meridian_1796134375029.jpg'],
      ['history', '/src/assets/images/history_deccan_silk_1796134394384.jpg'],
      ['biography', '/src/assets/images/bio_botanist_life_1796134396563.jpg'],
      ['self-development', '/src/assets/images/self_dev_deliberate_1796134447055.jpg'],
      ['literature', '/src/assets/images/lit_harbors_paper_1796134447411.jpg'],
    ];
    for (const [slug, url] of catImgUpdates) {
      db.prepare(`UPDATE categories SET image_url = ? WHERE slug = ?`).run(url, slug);
    }

    const bookCoverUpdates: Array<[string, string]> = [
      ['deccan-chronicle-of-ideas-magazine', '/src/assets/images/indian_mag_current_affairs_1796134373227.jpg'],
      ['monsoon-over-charminar', '/src/assets/images/indian_novel_charminar_1796134373185.jpg'],
      ['the-glass-meridian', '/src/assets/images/intl_novel_meridian_1796134375029.jpg'],
      ['notes-on-deliberate-reading', '/src/assets/images/self_dev_deliberate_1796134447055.jpg'],
      ['harbors-of-paper', '/src/assets/images/lit_harbors_paper_1796134447411.jpg'],
    ];
    for (const [slug, url] of bookCoverUpdates) {
      db.prepare(`UPDATE books SET cover_url = ? WHERE slug = ?`).run(url, slug);
    }

    db.prepare(`INSERT OR REPLACE INTO site_settings (key, value_json) VALUES ('all_categories_unique_covers_v1', '"applied"')`).run();
  }
}

seedInitialData();
ensureExpandedCatalogData();
