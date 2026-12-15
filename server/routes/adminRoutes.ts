import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { createDatabaseBackup } from '../backup.ts';
import { calculateOrderBreakdown, isValidOrderTransition } from '../commerce.ts';
import { db, PRIMARY_ADMIN_EMAIL, runInTransaction, safeJsonParse, UPLOAD_DIR_PATH } from '../db.ts';
import {
  type AuthenticatedRequest,
  consumeAdminSseTicket,
  extractAuthToken,
  getOAuthProviderStatus,
  invalidateUserSessions,
  isEmailAllowlistedAdmin,
  issueAdminSseTicket,
  requireAdmin,
  verifyAuthToken,
} from '../auth.ts';
import { mapAuthorRow, mapBookRow, mapCategoryRow, mapCollectionRow, mapOrderRow } from '../mappers.ts';
import {
  dispatchCodOrderEmails,
  formatOrderEmailText,
  isServerMailerConfigured,
  sendOrderStatusUpdateEmail,
  sendViaGmailApiToken,
} from '../mailer.ts';
import { addSseClient, emitLiveActivity, getRecentLiveEvents } from '../realtime.ts';
import { isSafeAssetUrl } from '../security.ts';

export const adminRouter = Router();

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const BOOK_SELECT = `
  SELECT b.*, a.name AS author_name, a.slug AS author_slug,
         c.name AS category_name, c.slug AS category_slug
  FROM books b
  JOIN authors a ON b.author_id = a.id
  JOIN categories c ON b.category_id = c.id
`;

// Issue short-lived single-use opaque ticket for SSE EventSource connection (no JWT in URL)
adminRouter.post('/activity/ticket', requireAdmin, (req: AuthenticatedRequest, res) => {
  const ticket = issueAdminSseTicket(req.authUser!.id);
  res.json({ ticket, expiresInMs: 30000 });
});

// Real-time SSE stream accepts only single-use ticket, Bearer header, or HttpOnly session cookie (never ?token=)
adminRouter.get('/activity/stream', (req, res) => {
  if (req.query.token) {
    return res.status(400).json({ error: 'Query token authentication is disabled. Request a stream ticket instead.' });
  }

  let authorizedUserId: number | null = null;
  const ticketParam = String(req.query.ticket || '').trim();
  if (ticketParam) {
    authorizedUserId = consumeAdminSseTicket(ticketParam);
  } else {
    const rawToken = extractAuthToken(req);
    const payload = rawToken ? verifyAuthToken(rawToken) : null;
    if (payload && payload.role === 'admin' && isEmailAllowlistedAdmin(payload.email)) {
      authorizedUserId = payload.uid;
    }
  }

  if (!authorizedUserId) {
    return res.status(403).json({ error: 'Administrator privileges required' });
  }

  const dbUser = db
    .prepare(`SELECT id, email, role, status FROM users WHERE id = ?`)
    .get(authorizedUserId) as { id: number; email: string; role: string; status: string } | undefined;
  if (!dbUser || dbUser.status !== 'active' || dbUser.role !== 'admin' || !isEmailAllowlistedAdmin(dbUser.email)) {
    return res.status(403).json({ error: 'Administrator privileges required' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`data: ${JSON.stringify({ type: 'connected', recent: getRecentLiveEvents() })}\n\n`);
  addSseClient(res);
});

adminRouter.use(requireAdmin);

function getDateFilterClause(range: string, from?: string, to?: string): { clause: string; params: string[] } {
  if (range === 'today') {
    return { clause: `created_at >= datetime('now', 'start of day')`, params: [] };
  }
  if (range === '7d') {
    return { clause: `created_at >= datetime('now', '-7 days')`, params: [] };
  }
  if (range === '90d') {
    return { clause: `created_at >= datetime('now', '-90 days')`, params: [] };
  }
  if (range === 'custom' && from && to) {
    return { clause: `date(created_at) BETWEEN date(?) AND date(?)`, params: [from, to] };
  }
  return { clause: `created_at >= datetime('now', '-30 days')`, params: [] };
}

adminRouter.get('/overview', (_req, res) => {
  try {
    const totalRegisteredUsers = (db.prepare(`SELECT COUNT(*) as c FROM users`).get() as { c: number }).c;
    const activeUsers = (
      db.prepare(`SELECT COUNT(*) as c FROM users WHERE status = 'active' AND last_login_at >= datetime('now', '-30 days')`).get() as {
        c: number;
      }
    ).c;
    const newRegistrations = (
      db.prepare(`SELECT COUNT(*) as c FROM users WHERE created_at >= datetime('now', '-7 days')`).get() as { c: number }
    ).c;
    const totalPageViews = (db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view'`).get() as { c: number }).c;
    const uniqueVisitors = (db.prepare(`SELECT COUNT(DISTINCT visitor_id) as c FROM analytics_events`).get() as { c: number }).c;
    const returningVisitors = (
      db.prepare(
        `SELECT COUNT(*) as c FROM (SELECT visitor_id FROM analytics_events GROUP BY visitor_id HAVING COUNT(DISTINCT date(created_at)) > 1)`
      ).get() as { c: number }
    ).c;
    const totalBooks = (db.prepare(`SELECT COUNT(*) as c FROM books`).get() as { c: number }).c;
    const totalBookViews = (db.prepare(`SELECT COALESCE(SUM(view_count), 0) as s FROM books`).get() as { s: number }).s;
    const totalSavedBooks = (db.prepare(`SELECT COUNT(*) as c FROM saved_books`).get() as { c: number }).c;
    const totalCollections = (db.prepare(`SELECT COUNT(*) as c FROM collections`).get() as { c: number }).c;
    const newsletterSubscribers = (
      db.prepare(`SELECT COUNT(*) as c FROM newsletter_subscribers WHERE status = 'subscribed'`).get() as { c: number }
    ).c;

    const orderRows = db.prepare(`SELECT status, total_amount_inr FROM orders`).all() as Array<{
      status: string;
      total_amount_inr: number;
    }>;
    const orderMetrics = calculateOrderBreakdown(orderRows);

    res.json({
      totalRegisteredUsers,
      totalPageViews,
      totalVisitors: uniqueVisitors,
      uniqueVisitors,
      returningVisitors,
      activeUsers,
      newRegistrations,
      totalBooks,
      totalBookViews,
      totalSavedBooks,
      totalCollections,
      newsletterSubscribers,
      ...orderMetrics,
      commerceStatus: 'Cash on Delivery (COD) Active',
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

adminRouter.get('/analytics', (req, res) => {
  try {
    const range = String(req.query.range || '30d');
    const from = String(req.query.from || '');
    const to = String(req.query.to || '');
    const { clause, params } = getDateFilterClause(range, from, to);

    const visitorSeries = db
      .prepare(
        `SELECT date(created_at) as day,
                COUNT(*) as pageViews,
                COUNT(DISTINCT visitor_id) as uniqueVisitors
         FROM analytics_events
         WHERE ${clause}
         GROUP BY date(created_at)
         ORDER BY day ASC`
      )
      .all(...params);

    const registrationSeries = db
      .prepare(
        `SELECT date(created_at) as day, COUNT(*) as count
         FROM users
         WHERE ${clause}
         GROUP BY date(created_at)
         ORDER BY day ASC`
      )
      .all(...params);

    const popularBooks = db
      .prepare(
        `SELECT b.id, b.title, b.slug, b.view_count as views,
                (SELECT COUNT(*) FROM saved_books sb WHERE sb.book_id = b.id) as saves
         FROM books b
         ORDER BY b.view_count DESC
         LIMIT 8`
      )
      .all();

    const topCategories = db
      .prepare(
        `SELECT c.name, c.slug,
                COALESCE(SUM(b.view_count), 0) as views,
                COUNT(b.id) as bookCount
         FROM categories c
         LEFT JOIN books b ON b.category_id = c.id
         GROUP BY c.id
         ORDER BY views DESC
         LIMIT 8`
      )
      .all();

    const topAuthors = db
      .prepare(
        `SELECT a.name, a.slug, COALESCE(SUM(b.view_count), 0) as views
         FROM authors a
         LEFT JOIN books b ON b.author_id = a.id
         GROUP BY a.id
         ORDER BY views DESC
         LIMIT 6`
      )
      .all();

    const topCollections = db
      .prepare(
        `SELECT target_label as name, COUNT(*) as views
         FROM analytics_events
         WHERE event_type = 'collection_view' AND target_label != '' AND ${clause}
         GROUP BY target_label
         ORDER BY views DESC
         LIMIT 6`
      )
      .all(...params);

    const topSearchTerms = db
      .prepare(
        `SELECT search_term as term, COUNT(*) as searches
         FROM analytics_events
         WHERE event_type = 'search' AND search_term != '' AND ${clause}
         GROUP BY lower(search_term)
         ORDER BY searches DESC
         LIMIT 10`
      )
      .all(...params);

    const providerDistribution = db
      .prepare(
        `SELECT provider, COUNT(*) as count
         FROM users
         GROUP BY provider`
      )
      .all();

    const landingPages = db
      .prepare(
        `SELECT path, COUNT(*) as views
         FROM analytics_events
         WHERE event_type = 'page_view' AND ${clause}
         GROUP BY path
         ORDER BY views DESC
         LIMIT 8`
      )
      .all(...params);

    const totalSessions = (
      db.prepare(`SELECT COUNT(DISTINCT NULLIF(session_id, '')) as c FROM analytics_events WHERE ${clause}`).get(...params) as {
        c: number;
      }
    ).c;
    const totalPageViews = (
      db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view' AND ${clause}`).get(...params) as {
        c: number;
      }
    ).c;
    const totalSearches = (
      db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'search' AND ${clause}`).get(...params) as {
        c: number;
      }
    ).c;
    const totalCollectionsCreated = (
      db.prepare(`SELECT COUNT(*) as c FROM reading_lists WHERE ${clause}`).get(...params) as { c: number }
    ).c;
    const totalBookSaves = (
      db.prepare(`SELECT COUNT(*) as c FROM saved_books`).get() as { c: number }
    ).c;

    res.json({
      visitorSeries,
      registrationSeries,
      popularBooks,
      topCategories,
      topAuthors,
      topCollections,
      topSearchTerms,
      providerDistribution,
      landingPages,
      engagement: {
        pagesPerSession: totalSessions > 0 ? Number((totalPageViews / totalSessions).toFixed(2)) : 0,
        totalSearches,
        totalCollectionsCreated,
        totalBookSaves,
      },
    });
  } catch (err) {
    console.error('Analytics report error:', err);
    res.status(500).json({ error: 'Failed to build analytics report.' });
  }
});

adminRouter.get('/activity', (_req, res) => {
  res.json({ events: getRecentLiveEvents() });
});

adminRouter.get('/users', (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const status = String(req.query.status || 'all');
    const provider = String(req.query.provider || 'all');

    let sql = `
      SELECT u.id, u.full_name, u.email, u.role, u.provider, u.status, u.avatar_url,
             u.email_verified, u.created_at, u.last_login_at,
             (SELECT COUNT(*) FROM saved_books sb WHERE sb.user_id = u.id) as saved_books_count,
             (SELECT COUNT(*) FROM reading_lists rl WHERE rl.user_id = u.id) as reading_lists_count
      FROM users u
      WHERE 1=1
    `;
    const params: any[] = [];
    if (q) {
      sql += ` AND (lower(u.full_name) LIKE ? OR lower(u.email) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`);
    }
    if (status !== 'all') {
      sql += ` AND u.status = ?`;
      params.push(status);
    }
    if (provider !== 'all') {
      sql += ` AND u.provider = ?`;
      params.push(provider);
    }
    sql += ` ORDER BY u.created_at DESC`;

    const users = db.prepare(sql).all(...params).map((u: any) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      provider: u.provider,
      status: u.status,
      avatarUrl: u.avatar_url,
      emailVerified: Boolean(u.email_verified),
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
      savedBooksCount: Number(u.saved_books_count || 0),
      readingListsCount: Number(u.reading_lists_count || 0),
    }));

    res.json({ users });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

adminRouter.patch('/users/:id/status', (req: AuthenticatedRequest, res) => {
  try {
    const targetId = Number(req.params.id);
    const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    const target = db.prepare(`SELECT id, email FROM users WHERE id = ?`).get(targetId) as
      | { id: number; email: string }
      | undefined;

    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && status === 'suspended') {
      return res.status(400).json({ error: 'The primary administrator account cannot be suspended.' });
    }

    db.prepare(`UPDATE users SET status = ? WHERE id = ?`).run(status, targetId);
    if (status === 'suspended') {
      invalidateUserSessions(targetId);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Update user status error:', err);
    res.status(500).json({ error: 'Failed to update user status.' });
  }
});

adminRouter.get('/auth-events', (req, res) => {
  try {
    const provider = String(req.query.provider || 'all');
    const eventType = String(req.query.eventType || 'all');
    const q = String(req.query.q || '').trim().toLowerCase();
    const from = String(req.query.from || '');
    const to = String(req.query.to || '');

    let sql = `SELECT * FROM auth_events WHERE 1=1`;
    const params: any[] = [];
    if (provider !== 'all') {
      sql += ` AND provider = ?`;
      params.push(provider);
    }
    if (eventType !== 'all') {
      sql += ` AND event_type = ?`;
      params.push(eventType);
    }
    if (q) {
      sql += ` AND lower(email) LIKE ?`;
      params.push(`%${q}%`);
    }
    if (from && to) {
      sql += ` AND date(created_at) BETWEEN date(?) AND date(?)`;
      params.push(from, to);
    }
    sql += ` ORDER BY created_at DESC LIMIT 200`;

    const events = db.prepare(sql).all(...params).map((e: any) => ({
      id: e.id,
      userId: e.user_id,
      email: e.email,
      provider: e.provider,
      eventType: e.event_type,
      status: e.status,
      details: e.details,
      createdAt: e.created_at,
    }));

    res.json({ events });
  } catch (err) {
    console.error('Auth events error:', err);
    res.status(500).json({ error: 'Failed to fetch authentication activity.' });
  }
});

// Upload validated base64 image into data/uploads/
adminRouter.post('/upload', (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must be under 3MB.' });
    }

    const fileName = `asset_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const resolved = path.resolve(UPLOAD_DIR_PATH, fileName);
    if (!resolved.startsWith(UPLOAD_DIR_PATH + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }
    fs.writeFileSync(resolved, buffer);
    res.status(201).json({ url: `/uploads/${fileName}` });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Failed to upload image.' });
  }
});

// Books CRUD
adminRouter.get('/books', (_req, res) => {
  const books = db.prepare(`${BOOK_SELECT} ORDER BY b.id DESC`).all().map(mapBookRow);
  res.json({ books });
});

adminRouter.post('/books', (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const authorId = Number(req.body?.authorId);
    const categoryId = Number(req.body?.categoryId);
    const coverUrl = String(req.body?.coverUrl || '/src/assets/images/cover_silent_cartography_1795701647868.jpg').trim();

    if (title.length < 2 || !Number.isInteger(authorId) || !Number.isInteger(categoryId)) {
      return res.status(400).json({ error: 'Title, author, and category are required.' });
    }
    if (!isSafeAssetUrl(coverUrl, true)) {
      return res.status(400).json({ error: 'Cover URL must be an http(s) link or local asset path.' });
    }

    const baseSlug = slugify(req.body?.slug || title) || `book-${Date.now()}`;
    const slugExists = db.prepare(`SELECT id FROM books WHERE slug = ?`).get(baseSlug);
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const priceInr = Math.max(49, Math.floor(Number(req.body?.priceInr || 399)));
    const stockCount = Math.max(0, Math.floor(Number(req.body?.stockCount ?? 25)));
    const isInStock = req.body?.isInStock === false || stockCount <= 0 ? 0 : 1;

    const result = db
      .prepare(
        `INSERT INTO books (
          title, slug, author_id, category_id, description, overview, why_explore,
          cover_url, topics_json, themes_json, publication_info, publisher,
          is_verified_pub, is_featured, is_trending, is_published, price_inr, stock_count, is_in_stock
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title,
        slug,
        authorId,
        categoryId,
        String(req.body?.description || ''),
        String(req.body?.overview || ''),
        String(req.body?.whyExplore || ''),
        coverUrl,
        JSON.stringify(Array.isArray(req.body?.topics) ? req.body.topics : []),
        JSON.stringify(Array.isArray(req.body?.themes) ? req.body.themes : []),
        String(req.body?.publicationInfo || ''),
        String(req.body?.publisher || ''),
        req.body?.isVerifiedPub ? 1 : 0,
        req.body?.isFeatured ? 1 : 0,
        req.body?.isTrending ? 1 : 0,
        req.body?.isPublished === false ? 0 : 1,
        priceInr,
        stockCount,
        isInStock
      );

    const book = mapBookRow(
      db.prepare(`${BOOK_SELECT} WHERE b.id = ?`).get(Number(result.lastInsertRowid))
    );

    emitLiveActivity({
      type: 'catalog',
      title: 'Book added to catalog',
      actor: 'Admin',
      detail: book.title,
    });

    res.status(201).json({ book });
  } catch (err) {
    console.error('Create book error:', err);
    res.status(500).json({ error: 'Failed to create book.' });
  }
});

adminRouter.put('/books/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT id, stock_count, is_in_stock FROM books WHERE id = ?`).get(id) as
      | { id: number; stock_count: number; is_in_stock: number }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Book not found.' });

    const title = String(req.body?.title || '').trim();
    if (title.length < 2) return res.status(400).json({ error: 'Title is required.' });
    const coverUrl = String(req.body?.coverUrl || '').trim();
    if (!isSafeAssetUrl(coverUrl, true)) {
      return res.status(400).json({ error: 'Cover URL must be an http(s) link or local asset path.' });
    }

    const priceInr = Math.max(49, Math.floor(Number(req.body?.priceInr || 399)));
    const stockCount =
      req.body?.stockCount !== undefined
        ? Math.max(0, Math.floor(Number(req.body.stockCount)))
        : Number(existing.stock_count ?? 25);
    const isInStock =
      req.body?.isInStock !== undefined
        ? req.body.isInStock && stockCount > 0
          ? 1
          : 0
        : stockCount > 0
        ? 1
        : 0;

    db.prepare(
      `UPDATE books SET
        title = ?, author_id = ?, category_id = ?, description = ?, overview = ?, why_explore = ?,
        cover_url = ?, topics_json = ?, themes_json = ?, publication_info = ?, publisher = ?,
        is_verified_pub = ?, is_featured = ?, is_trending = ?, is_published = ?, price_inr = ?,
        stock_count = ?, is_in_stock = ?
       WHERE id = ?`
    ).run(
      title,
      Number(req.body?.authorId),
      Number(req.body?.categoryId),
      String(req.body?.description || ''),
      String(req.body?.overview || ''),
      String(req.body?.whyExplore || ''),
      coverUrl,
      JSON.stringify(Array.isArray(req.body?.topics) ? req.body.topics : []),
      JSON.stringify(Array.isArray(req.body?.themes) ? req.body.themes : []),
      String(req.body?.publicationInfo || ''),
      String(req.body?.publisher || ''),
      req.body?.isVerifiedPub ? 1 : 0,
      req.body?.isFeatured ? 1 : 0,
      req.body?.isTrending ? 1 : 0,
      req.body?.isPublished === false ? 0 : 1,
      priceInr,
      stockCount,
      isInStock,
      id
    );

    const book = mapBookRow(db.prepare(`${BOOK_SELECT} WHERE b.id = ?`).get(id));
    res.json({ book });
  } catch (err) {
    console.error('Update book error:', err);
    res.status(500).json({ error: 'Failed to update book.' });
  }
});

adminRouter.delete('/books/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const orderRefs = (db.prepare(`SELECT COUNT(*) as c FROM orders WHERE book_id = ?`).get(id) as { c: number }).c;
    if (orderRefs > 0) {
      return res.status(409).json({
        error: `Cannot delete this book because ${orderRefs} order record(s) reference it. Mark it unpublished/draft instead to preserve order history.`,
      });
    }
    const result = db.prepare(`DELETE FROM books WHERE id = ?`).run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Book not found.' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete book error:', err);
    res.status(500).json({ error: 'Failed to delete book.' });
  }
});

// Authors CRUD
adminRouter.post('/authors', (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Author name is required.' });
    const portraitUrl = String(req.body?.portraitUrl || '').trim();
    if (!isSafeAssetUrl(portraitUrl, true)) {
      return res.status(400).json({ error: 'Portrait URL must be an http(s) link or local asset path.' });
    }

    const baseSlug = slugify(name) || `author-${Date.now()}`;
    const slugExists = db.prepare(`SELECT id FROM authors WHERE slug = ?`).get(baseSlug);
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const result = db
      .prepare(
        `INSERT INTO authors (name, slug, biography, portrait_url, expertise_json, verified_bio)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        slug,
        String(req.body?.biography || ''),
        portraitUrl,
        JSON.stringify(Array.isArray(req.body?.expertise) ? req.body.expertise : []),
        req.body?.verifiedBio ? 1 : 0
      );

    const author = mapAuthorRow(db.prepare(`SELECT * FROM authors WHERE id = ?`).get(Number(result.lastInsertRowid)));
    res.status(201).json({ author });
  } catch (err) {
    console.error('Create author error:', err);
    res.status(500).json({ error: 'Failed to create author.' });
  }
});

adminRouter.put('/authors/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Author name is required.' });
    const portraitUrl = String(req.body?.portraitUrl || '').trim();
    if (!isSafeAssetUrl(portraitUrl, true)) {
      return res.status(400).json({ error: 'Portrait URL must be an http(s) link or local asset path.' });
    }

    db.prepare(
      `UPDATE authors SET name = ?, biography = ?, portrait_url = ?, expertise_json = ?, verified_bio = ? WHERE id = ?`
    ).run(
      name,
      String(req.body?.biography || ''),
      portraitUrl,
      JSON.stringify(Array.isArray(req.body?.expertise) ? req.body.expertise : []),
      req.body?.verifiedBio ? 1 : 0,
      id
    );

    const author = mapAuthorRow(db.prepare(`SELECT * FROM authors WHERE id = ?`).get(id));
    res.json({ author });
  } catch (err) {
    console.error('Update author error:', err);
    res.status(500).json({ error: 'Failed to update author.' });
  }
});

adminRouter.delete('/authors/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const linked = (db.prepare(`SELECT COUNT(*) as c FROM books WHERE author_id = ?`).get(id) as { c: number }).c;
    if (linked > 0) {
      return res.status(400).json({ error: 'Reassign or remove books by this author before deleting.' });
    }
    db.prepare(`DELETE FROM authors WHERE id = ?`).run(id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete author error:', err);
    res.status(500).json({ error: 'Failed to delete author.' });
  }
});

// Categories CRUD
adminRouter.post('/categories', (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
    const imageUrl = String(req.body?.imageUrl || '/src/assets/images/collection_curated_shelf_1795701651848.jpg').trim();
    if (!isSafeAssetUrl(imageUrl, true)) {
      return res.status(400).json({ error: 'Image URL must be an http(s) link or local asset path.' });
    }

    const baseSlug = slugify(name) || `category-${Date.now()}`;
    const slugExists = db.prepare(`SELECT id FROM categories WHERE slug = ?`).get(baseSlug);
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const result = db
      .prepare(`INSERT INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?)`)
      .run(
        name,
        slug,
        String(req.body?.description || ''),
        imageUrl,
        Number(req.body?.displayOrder || 0)
      );

    const category = mapCategoryRow(
      db.prepare(`SELECT * FROM categories WHERE id = ?`).get(Number(result.lastInsertRowid))
    );
    res.status(201).json({ category });
  } catch (err) {
    console.error('Create category error:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

adminRouter.put('/categories/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
    const imageUrl = String(req.body?.imageUrl || '').trim();
    if (!isSafeAssetUrl(imageUrl, true)) {
      return res.status(400).json({ error: 'Image URL must be an http(s) link or local asset path.' });
    }

    db.prepare(`UPDATE categories SET name = ?, description = ?, image_url = ?, display_order = ? WHERE id = ?`).run(
      name,
      String(req.body?.description || ''),
      imageUrl,
      Number(req.body?.displayOrder || 0),
      id
    );

    const category = mapCategoryRow(db.prepare(`SELECT * FROM categories WHERE id = ?`).get(id));
    res.json({ category });
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

adminRouter.delete('/categories/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const linked = (db.prepare(`SELECT COUNT(*) as c FROM books WHERE category_id = ?`).get(id) as { c: number }).c;
    if (linked > 0) {
      return res.status(400).json({ error: 'Reassign books in this category before deleting.' });
    }
    db.prepare(`DELETE FROM categories WHERE id = ?`).run(id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// Collections CRUD
adminRouter.get('/collections', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM collections ORDER BY display_order ASC, id DESC`).all();
  const collections = rows.map((col: any) => {
    const books = db
      .prepare(
        `${BOOK_SELECT}
         JOIN collection_books cb ON cb.book_id = b.id
         WHERE cb.collection_id = ?
         ORDER BY cb.sort_order ASC`
      )
      .all(col.id)
      .map(mapBookRow);
    return { ...mapCollectionRow(col), books, bookCount: books.length };
  });
  res.json({ collections });
});

adminRouter.post('/collections', (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Collection name is required.' });
    const baseSlug = slugify(name) || `collection-${Date.now()}`;
    const slugExists = db.prepare(`SELECT id FROM collections WHERE slug = ?`).get(baseSlug);
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const result = db
      .prepare(
        `INSERT INTO collections (name, slug, description, cover_url, is_featured, is_published, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        slug,
        String(req.body?.description || ''),
        String(req.body?.coverUrl || '/src/assets/images/collection_curated_shelf_1795701651848.jpg'),
        req.body?.isFeatured ? 1 : 0,
        req.body?.isPublished === false ? 0 : 1,
        Number(req.body?.displayOrder || 0)
      );

    const colId = Number(result.lastInsertRowid);
    const bookIds: number[] = Array.isArray(req.body?.bookIds) ? req.body.bookIds.map(Number) : [];
    const insertBook = db.prepare(`INSERT OR IGNORE INTO collection_books (collection_id, book_id, sort_order) VALUES (?, ?, ?)`);
    bookIds.forEach((bId, idx) => {
      if (bId > 0) insertBook.run(colId, bId, idx + 1);
    });

    const collection = mapCollectionRow(db.prepare(`SELECT * FROM collections WHERE id = ?`).get(colId));
    res.status(201).json({ collection });
  } catch (err) {
    console.error('Create collection error:', err);
    res.status(500).json({ error: 'Failed to create collection.' });
  }
});

adminRouter.put('/collections/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Collection name is required.' });

    db.prepare(
      `UPDATE collections SET name = ?, description = ?, cover_url = ?, is_featured = ?, is_published = ?, display_order = ? WHERE id = ?`
    ).run(
      name,
      String(req.body?.description || ''),
      String(req.body?.coverUrl || ''),
      req.body?.isFeatured ? 1 : 0,
      req.body?.isPublished === false ? 0 : 1,
      Number(req.body?.displayOrder || 0),
      id
    );

    if (Array.isArray(req.body?.bookIds)) {
      db.prepare(`DELETE FROM collection_books WHERE collection_id = ?`).run(id);
      const insertBook = db.prepare(`INSERT OR IGNORE INTO collection_books (collection_id, book_id, sort_order) VALUES (?, ?, ?)`);
      req.body.bookIds.map(Number).forEach((bId: number, idx: number) => {
        if (bId > 0) insertBook.run(id, bId, idx + 1);
      });
    }

    const collection = mapCollectionRow(db.prepare(`SELECT * FROM collections WHERE id = ?`).get(id));
    res.json({ collection });
  } catch (err) {
    console.error('Update collection error:', err);
    res.status(500).json({ error: 'Failed to update collection.' });
  }
});

adminRouter.delete('/collections/:id', (req, res) => {
  db.prepare(`DELETE FROM collections WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Homepage CMS
adminRouter.get('/homepage', (_req, res) => {
  const row = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'homepage'`).get() as
    | { value_json: string }
    | undefined;
  res.json({ settings: safeJsonParse(row?.value_json, {}) });
});

adminRouter.put('/homepage', (req, res) => {
  try {
    const settings = req.body?.settings || {};
    db.prepare(
      `INSERT INTO site_settings (key, value_json, updated_at) VALUES ('homepage', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
    ).run(JSON.stringify(settings));
    res.json({ ok: true, settings });
  } catch (err) {
    console.error('Homepage settings error:', err);
    res.status(500).json({ error: 'Failed to save homepage settings.' });
  }
});

// Newsletter Management
adminRouter.get('/newsletter', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || 'all');
  let sql = `SELECT * FROM newsletter_subscribers WHERE 1=1`;
  const params: any[] = [];
  if (q) {
    sql += ` AND lower(email) LIKE ?`;
    params.push(`%${q}%`);
  }
  if (status !== 'all') {
    sql += ` AND status = ?`;
    params.push(status);
  }
  sql += ` ORDER BY subscribed_at DESC`;
  const subscribers = db.prepare(sql).all(...params).map((r: any) => ({
    id: r.id,
    email: r.email,
    status: r.status,
    subscribedAt: r.subscribed_at,
  }));
  res.json({ subscribers });
});

adminRouter.patch('/newsletter/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
  db.prepare(`UPDATE newsletter_subscribers SET status = ? WHERE id = ?`).run(status, id);
  res.json({ ok: true });
});

adminRouter.get('/newsletter/export', (_req, res) => {
  const rows = db.prepare(`SELECT email, status, subscribed_at FROM newsletter_subscribers ORDER BY subscribed_at DESC`).all() as any[];
  const csvLines = ['email,status,subscribed_at'];
  for (const r of rows) {
    const safeEmail = `"${String(r.email).replace(/"/g, '""')}"`;
    csvLines.push(`${safeEmail},${r.status},${r.subscribed_at}`);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.csv"');
  res.send(csvLines.join('\n'));
});

// Notifications
adminRouter.get('/notifications', (_req, res) => {
  const notifications = db
    .prepare(`SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 60`)
    .all()
    .map((n: any) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));
  res.json({ notifications });
});

adminRouter.post('/notifications/read-all', (_req, res) => {
  db.prepare(`UPDATE admin_notifications SET is_read = 1`).run();
  res.json({ ok: true });
});

adminRouter.patch('/notifications/:id/read', (req, res) => {
  db.prepare(`UPDATE admin_notifications SET is_read = 1 WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// COD Orders Management
adminRouter.get('/orders', (req, res) => {
  try {
    const status = String(req.query.status || 'all');
    const q = String(req.query.q || '').trim().toLowerCase();
    let sql = `SELECT * FROM orders WHERE 1=1`;
    const params: any[] = [];
    if (status !== 'all') {
      sql += ` AND status = ?`;
      params.push(status);
    }
    if (q) {
      sql += ` AND (lower(order_number) LIKE ? OR lower(customer_name) LIKE ? OR lower(customer_email) LIKE ? OR lower(book_title) LIKE ? OR lower(customer_phone) LIKE ?)`;
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }
    sql += ` ORDER BY created_at DESC LIMIT 200`;
    const orders = db.prepare(sql).all(...params).map(mapOrderRow);
    res.json({ orders, mailerConfigured: isServerMailerConfigured() });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Failed to load COD orders.' });
  }
});

adminRouter.patch('/orders/:id/status', (req, res) => {
  try {
    const id = Number(req.params.id);
    const allowed = new Set(['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled']);
    const nextStatus = String(req.body?.status || '').toLowerCase();
    if (!allowed.has(nextStatus)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    const existing = db
      .prepare(`SELECT id, order_number, book_id, book_title, quantity, status, customer_name, customer_email, total_amount_inr FROM orders WHERE id = ?`)
      .get(id) as
      | {
          id: number;
          order_number: string;
          book_id: number;
          book_title: string;
          quantity: number;
          status: string;
          customer_name: string;
          customer_email: string;
          total_amount_inr: number;
        }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Order not found.' });

    if (!isValidOrderTransition(existing.status, nextStatus)) {
      return res.status(409).json({
        error: `Cannot move a "${existing.status}" order back to "${nextStatus}".`,
      });
    }

    runInTransaction(() => {
      db.prepare(`UPDATE orders SET status = ? WHERE id = ?`).run(nextStatus, id);
      if (nextStatus === 'cancelled' && existing.status !== 'cancelled') {
        db.prepare(`UPDATE books SET stock_count = stock_count + ?, is_in_stock = 1 WHERE id = ?`).run(
          existing.quantity,
          existing.book_id
        );
      }
    });

    if (existing.status !== nextStatus) {
      emitLiveActivity({
        type: 'order',
        title: `Order ${existing.order_number} updated`,
        actor: 'Admin',
        detail: `Status changed to ${nextStatus}`,
      });
      void sendOrderStatusUpdateEmail(
        {
          orderNumber: existing.order_number,
          bookTitle: existing.book_title,
          customerName: existing.customer_name,
          customerEmail: existing.customer_email,
          totalAmountInr: existing.total_amount_inr,
        },
        nextStatus
      );
    }

    const order = mapOrderRow(db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id));
    res.json({ order });
  } catch (err) {
    console.error('Update order status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

adminRouter.post('/orders/:id/notify-gmail', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const row = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as any;
    if (!row) return res.status(404).json({ error: 'Order not found.' });

    const order = mapOrderRow(row);
    const payload = {
      orderNumber: order.orderNumber,
      bookTitle: order.bookTitle,
      quantity: order.quantity,
      unitPriceInr: order.unitPriceInr,
      totalAmountInr: order.totalAmountInr,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      deliveryAddress: order.deliveryAddress,
      city: order.city,
      state: order.state,
      pincode: order.pincode,
      notes: order.notes,
    };

    const gmailToken = typeof req.headers['x-gmail-token'] === 'string' ? req.headers['x-gmail-token'].trim() : '';

    if (gmailToken) {
      const adminRes = await sendViaGmailApiToken(
        gmailToken,
        PRIMARY_ADMIN_EMAIL,
        `COD Order Notification ${order.orderNumber}: ${order.bookTitle}`,
        formatOrderEmailText(payload, 'admin')
      );
      const custRes = await sendViaGmailApiToken(
        gmailToken,
        order.customerEmail,
        `Order Confirmed (${order.orderNumber}) — Decent Book Store`,
        formatOrderEmailText(payload, 'customer')
      );

      if (!adminRes.sent) {
        return res.status(502).json({ error: adminRes.error || 'Gmail API failed to send notification.' });
      }
      db.prepare(`UPDATE orders SET gmail_admin_status = 'sent_gmail_api', gmail_customer_status = ? WHERE id = ?`).run(
        custRes.sent ? 'sent_gmail_api' : order.gmailCustomerStatus,
        id
      );
      const updated = mapOrderRow(db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id));
      return res.json({ order: updated, method: 'gmail_api' });
    }

    if (isServerMailerConfigured()) {
      const result = await dispatchCodOrderEmails(payload);
      db.prepare(`UPDATE orders SET gmail_admin_status = ?, gmail_customer_status = ? WHERE id = ?`).run(
        result.adminStatus,
        result.customerStatus,
        id
      );
      const updated = mapOrderRow(db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id));
      return res.json({ order: updated, method: 'smtp' });
    }

    return res.status(400).json({
      error: 'Connect with Google Sign-In on Admin Login (with Gmail send permission) or configure GMAIL_USER & GMAIL_APP_PASSWORD.',
    });
  } catch (err) {
    console.error('Notify Gmail error:', err);
    res.status(500).json({ error: 'Unable to dispatch Gmail alert.' });
  }
});

// Admin Settings & Allowlist
adminRouter.get('/settings', (_req, res) => {
  const allowlist = db.prepare(`SELECT email, added_by, created_at FROM admin_allowlist ORDER BY created_at ASC`).all();
  const contacts = db.prepare(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 30`).all();
  res.json({
    allowlist,
    contacts,
    providers: getOAuthProviderStatus(),
    mailerConfigured: isServerMailerConfigured(),
  });
});

adminRouter.post('/settings/allowlist', (_req, res) => {
  return res.status(403).json({
    error: `Administrator access is restricted exclusively to ${PRIMARY_ADMIN_EMAIL}. Additional administrators cannot be added.`,
  });
});

adminRouter.delete('/settings/allowlist/:email', (req, res) => {
  const email = decodeURIComponent(String(req.params.email || '')).toLowerCase();
  if (email === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return res.status(400).json({ error: 'The primary administrator cannot be removed.' });
  }
  db.prepare(`DELETE FROM admin_allowlist WHERE lower(email) = lower(?)`).run(email);
  db.prepare(`UPDATE users SET role = 'user' WHERE lower(email) = lower(?)`).run(email);
  res.json({ ok: true });
});

// Safe database backup trigger inside data/backups/
adminRouter.post('/backup', (_req, res) => {
  try {
    const backup = createDatabaseBackup();
    res.status(201).json({
      ok: true,
      fileName: backup.fileName,
      bytes: backup.bytes,
      createdAt: backup.createdAt,
    });
  } catch (err) {
    console.error('Database backup error:', err);
    res.status(500).json({ error: 'Unable to create database snapshot.' });
  }
});
