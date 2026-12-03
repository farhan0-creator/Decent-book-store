import { Router } from 'express';
import { db, safeJsonParse } from '../db.ts';
import { optionalAuth, type AuthenticatedRequest } from '../auth.ts';
import { mapAuthorRow, mapBookRow, mapCategoryRow, mapCollectionRow, mapOrderRow } from '../mappers.ts';
import { dispatchCodOrderEmails, isServerMailerConfigured } from '../mailer.ts';
import { createAdminNotification, emitLiveActivity } from '../realtime.ts';

export const publicRouter = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const BOOK_SELECT = `
  SELECT b.*, a.name AS author_name, a.slug AS author_slug,
         c.name AS category_name, c.slug AS category_slug
  FROM books b
  JOIN authors a ON b.author_id = a.id
  JOIN categories c ON b.category_id = c.id
`;

publicRouter.get('/home', (_req, res) => {
  try {
    const settingsRow = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'homepage'`).get() as
      | { value_json: string }
      | undefined;
    const settings = safeJsonParse(settingsRow?.value_json, {
      heroHeadline: 'Every Great Read Begins With Discovery.',
      heroDescription: 'Explore books, discover remarkable authors and find ideas that inspire your curiosity.',
      heroImageUrl: '/src/assets/images/hero_editorial_library_1795701648079.jpg',
      promoBannerText: '',
      promoBannerEnabled: false,
      showFeaturedSection: true,
      showCategoriesSection: true,
      showRecentSection: true,
      showTrendingSection: true,
      showAuthorsSection: true,
      showCollectionsSection: true,
      showRecommendationsSection: true,
      showNewsletterSection: true,
    });

    const featuredBooks = db
      .prepare(`${BOOK_SELECT} WHERE b.is_published = 1 AND b.is_featured = 1 ORDER BY b.created_at DESC LIMIT 8`)
      .all()
      .map(mapBookRow);

    const recentBooks = db
      .prepare(`${BOOK_SELECT} WHERE b.is_published = 1 ORDER BY b.created_at DESC, b.id DESC LIMIT 8`)
      .all()
      .map(mapBookRow);

    const trendingBooks = db
      .prepare(`${BOOK_SELECT} WHERE b.is_published = 1 AND b.is_trending = 1 ORDER BY b.view_count DESC LIMIT 8`)
      .all()
      .map(mapBookRow);

    const categories = db
      .prepare(
        `SELECT c.*, COUNT(CASE WHEN b.is_published = 1 THEN 1 END) AS book_count
         FROM categories c
         LEFT JOIN books b ON b.category_id = c.id
         GROUP BY c.id
         ORDER BY c.display_order ASC, c.name ASC`
      )
      .all()
      .map(mapCategoryRow);

    const authors = db
      .prepare(
        `SELECT a.*, COUNT(CASE WHEN b.is_published = 1 THEN 1 END) AS book_count
         FROM authors a
         LEFT JOIN books b ON b.author_id = a.id
         GROUP BY a.id
         ORDER BY book_count DESC, a.name ASC
         LIMIT 6`
      )
      .all()
      .map(mapAuthorRow);

    const collectionsRaw = db
      .prepare(
        `SELECT col.*, COUNT(cb.book_id) AS book_count
         FROM collections col
         LEFT JOIN collection_books cb ON cb.collection_id = col.id
         WHERE col.is_published = 1
         GROUP BY col.id
         ORDER BY col.is_featured DESC, col.display_order ASC`
      )
      .all();

    const collections = collectionsRaw.map((col: any) => {
      const colBooks = db
        .prepare(
          `${BOOK_SELECT}
           JOIN collection_books cb ON cb.book_id = b.id
           WHERE cb.collection_id = ? AND b.is_published = 1
           ORDER BY cb.sort_order ASC`
        )
        .all(col.id)
        .map(mapBookRow);
      return { ...mapCollectionRow(col), books: colBooks };
    });

    res.json({
      settings,
      featuredBooks,
      recentBooks,
      trendingBooks,
      categories,
      authors,
      collections,
    });
  } catch (err) {
    console.error('Home fetch error:', err);
    res.status(500).json({ error: 'Failed to load homepage content.' });
  }
});

publicRouter.get('/books', (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const topic = String(req.query.topic || '').trim().toLowerCase();
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const sort = String(req.query.sort || 'newest');

    let sql = `${BOOK_SELECT} WHERE b.is_published = 1`;
    const params: any[] = [];

    if (featured) {
      sql += ` AND b.is_featured = 1`;
    }
    if (category && category !== 'all') {
      sql += ` AND lower(c.slug) = ?`;
      params.push(category);
    }
    if (q) {
      sql += ` AND (lower(b.title) LIKE ? OR lower(a.name) LIKE ? OR lower(b.description) LIKE ? OR lower(b.topics_json) LIKE ? OR lower(c.name) LIKE ?)`;
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }
    if (topic && topic !== 'all') {
      sql += ` AND (lower(b.topics_json) LIKE ? OR lower(b.themes_json) LIKE ?)`;
      const tLike = `%${topic}%`;
      params.push(tLike, tLike);
    }

    if (sort === 'alphabetical') {
      sql += ` ORDER BY b.title ASC`;
    } else if (sort === 'popular') {
      sql += ` ORDER BY b.view_count DESC, b.id DESC`;
    } else {
      sql += ` ORDER BY b.created_at DESC, b.id DESC`;
    }

    const books = db.prepare(sql).all(...params).map(mapBookRow);
    res.json({ books });
  } catch (err) {
    console.error('Books list error:', err);
    res.status(500).json({ error: 'Failed to fetch books.' });
  }
});

publicRouter.get('/books/:slug', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const row = db.prepare(`${BOOK_SELECT} WHERE b.slug = ? AND b.is_published = 1`).get(slug);
    if (!row) {
      return res.status(404).json({ error: 'Book not found.' });
    }

    const book = mapBookRow(row);
    db.prepare(`UPDATE books SET view_count = view_count + 1 WHERE id = ?`).run(book.id);
    book.viewCount += 1;

    const visitorId = String(req.headers['x-visitor-id'] || 'anon');
    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, path)
       VALUES (?, ?, 'book_view', 'book', ?, ?, ?)`
    ).run(visitorId, req.authUser?.id ?? null, book.id, book.title, `/books/${book.slug}`);

    emitLiveActivity({
      type: 'book_view',
      title: 'Book explored',
      actor: req.authUser?.email || 'Guest visitor',
      detail: book.title,
    });

    const sameAuthorBooks = db
      .prepare(`${BOOK_SELECT} WHERE b.author_id = ? AND b.id != ? AND b.is_published = 1 ORDER BY b.id DESC LIMIT 4`)
      .all(book.authorId, book.id)
      .map(mapBookRow);

    const relatedBooks = db
      .prepare(
        `${BOOK_SELECT} WHERE b.category_id = ? AND b.id != ? AND b.is_published = 1 ORDER BY b.view_count DESC LIMIT 4`
      )
      .all(book.categoryId, book.id)
      .map(mapBookRow);

    const author = mapAuthorRow(db.prepare(`SELECT * FROM authors WHERE id = ?`).get(book.authorId));

    res.json({
      book,
      author,
      sameAuthorBooks,
      relatedBooks,
    });
  } catch (err) {
    console.error('Book detail error:', err);
    res.status(500).json({ error: 'Failed to load book details.' });
  }
});

publicRouter.get('/categories', (_req, res) => {
  try {
    const categories = db
      .prepare(
        `SELECT c.*, COUNT(CASE WHEN b.is_published = 1 THEN 1 END) AS book_count
         FROM categories c
         LEFT JOIN books b ON b.category_id = c.id
         GROUP BY c.id
         ORDER BY c.display_order ASC, c.name ASC`
      )
      .all()
      .map(mapCategoryRow);
    res.json({ categories });
  } catch (err) {
    console.error('Categories error:', err);
    res.status(500).json({ error: 'Failed to fetch categories.' });
  }
});

publicRouter.get('/categories/:slug', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const row = db.prepare(`SELECT * FROM categories WHERE slug = ?`).get(slug);
    if (!row) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    const category = mapCategoryRow(row);
    const books = db
      .prepare(`${BOOK_SELECT} WHERE b.category_id = ? AND b.is_published = 1 ORDER BY b.view_count DESC`)
      .all(category.id)
      .map(mapBookRow);

    const visitorId = String(req.headers['x-visitor-id'] || 'anon');
    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, path)
       VALUES (?, ?, 'category_view', 'category', ?, ?, ?)`
    ).run(visitorId, req.authUser?.id ?? null, category.id, category.name, `/categories/${category.slug}`);

    res.json({ category: { ...category, bookCount: books.length }, books });
  } catch (err) {
    console.error('Category detail error:', err);
    res.status(500).json({ error: 'Failed to load category.' });
  }
});

publicRouter.get('/authors', (_req, res) => {
  try {
    const authors = db
      .prepare(
        `SELECT a.*, COUNT(CASE WHEN b.is_published = 1 THEN 1 END) AS book_count
         FROM authors a
         LEFT JOIN books b ON b.author_id = a.id
         GROUP BY a.id
         ORDER BY a.name ASC`
      )
      .all()
      .map(mapAuthorRow);
    res.json({ authors });
  } catch (err) {
    console.error('Authors error:', err);
    res.status(500).json({ error: 'Failed to fetch authors.' });
  }
});

publicRouter.get('/authors/:slug', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const row = db.prepare(`SELECT * FROM authors WHERE slug = ?`).get(slug);
    if (!row) {
      return res.status(404).json({ error: 'Author not found.' });
    }
    const author = mapAuthorRow(row);
    const books = db
      .prepare(`${BOOK_SELECT} WHERE b.author_id = ? AND b.is_published = 1 ORDER BY b.created_at DESC`)
      .all(author.id)
      .map(mapBookRow);

    const relatedAuthors = db
      .prepare(`SELECT * FROM authors WHERE id != ? ORDER BY RANDOM() LIMIT 3`)
      .all(author.id)
      .map(mapAuthorRow);

    const visitorId = String(req.headers['x-visitor-id'] || 'anon');
    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, path)
       VALUES (?, ?, 'author_view', 'author', ?, ?, ?)`
    ).run(visitorId, req.authUser?.id ?? null, author.id, author.name, `/authors/${author.slug}`);

    res.json({ author: { ...author, bookCount: books.length }, books, relatedAuthors });
  } catch (err) {
    console.error('Author detail error:', err);
    res.status(500).json({ error: 'Failed to load author.' });
  }
});

publicRouter.get('/collections', (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT col.*, COUNT(cb.book_id) AS book_count
         FROM collections col
         LEFT JOIN collection_books cb ON cb.collection_id = col.id
         WHERE col.is_published = 1
         GROUP BY col.id
         ORDER BY col.display_order ASC, col.id DESC`
      )
      .all();

    const collections = rows.map((col: any) => {
      const books = db
        .prepare(
          `${BOOK_SELECT}
           JOIN collection_books cb ON cb.book_id = b.id
           WHERE cb.collection_id = ? AND b.is_published = 1
           ORDER BY cb.sort_order ASC`
        )
        .all(col.id)
        .map(mapBookRow);
      return { ...mapCollectionRow(col), books };
    });

    res.json({ collections });
  } catch (err) {
    console.error('Collections error:', err);
    res.status(500).json({ error: 'Failed to fetch collections.' });
  }
});

publicRouter.get('/collections/:slug', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const row = db.prepare(`SELECT * FROM collections WHERE slug = ? AND is_published = 1`).get(slug) as any;
    if (!row) {
      return res.status(404).json({ error: 'Collection not found.' });
    }
    const books = db
      .prepare(
        `${BOOK_SELECT}
         JOIN collection_books cb ON cb.book_id = b.id
         WHERE cb.collection_id = ? AND b.is_published = 1
         ORDER BY cb.sort_order ASC`
      )
      .all(row.id)
      .map(mapBookRow);

    const visitorId = String(req.headers['x-visitor-id'] || 'anon');
    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, path)
       VALUES (?, ?, 'collection_view', 'collection', ?, ?, ?)`
    ).run(visitorId, req.authUser?.id ?? null, row.id, row.name, `/collections/${row.slug}`);

    res.json({ collection: { ...mapCollectionRow(row), bookCount: books.length, books } });
  } catch (err) {
    console.error('Collection detail error:', err);
    res.status(500).json({ error: 'Failed to load collection.' });
  }
});

publicRouter.post('/analytics/event', optionalAuth, (req: AuthenticatedRequest, res) => {
  try {
    const eventType = String(req.body?.eventType || 'page_view').slice(0, 64);
    const visitorId = String(req.body?.visitorId || req.headers['x-visitor-id'] || 'anon').slice(0, 80);
    const sessionId = String(req.body?.sessionId || '').slice(0, 80);
    const path = String(req.body?.path || '/').slice(0, 200);
    const searchTerm = String(req.body?.searchTerm || '').trim().slice(0, 120);
    const targetType = String(req.body?.targetType || '').slice(0, 40);
    const targetId = typeof req.body?.targetId === 'number' ? req.body.targetId : null;
    const targetLabel = String(req.body?.targetLabel || '').slice(0, 140);

    const allowedEvents = new Set(['page_view', 'search', 'book_view', 'collection_view', 'author_view', 'category_view']);
    if (!allowedEvents.has(eventType)) {
      return res.status(400).json({ error: 'Unsupported event type' });
    }

    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, search_term, path, session_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(visitorId, req.authUser?.id ?? null, eventType, targetType, targetId, targetLabel, searchTerm, path, sessionId);

    res.json({ ok: true });
  } catch (err) {
    console.error('Analytics event error:', err);
    res.status(500).json({ error: 'Failed to record event' });
  }
});

publicRouter.post('/newsletter/subscribe', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    db.prepare(
      `INSERT INTO newsletter_subscribers (email, status, subscribed_at)
       VALUES (?, 'subscribed', datetime('now'))
       ON CONFLICT(email) DO UPDATE SET status = 'subscribed', subscribed_at = datetime('now')`
    ).run(email);

    createAdminNotification('newsletter', 'New Newsletter Subscriber', `${email} subscribed to reading dispatches.`);
    emitLiveActivity({
      type: 'newsletter',
      title: 'Newsletter subscription',
      actor: email,
      detail: 'Subscribed to editorial dispatches',
    });

    res.status(201).json({ ok: true, message: 'You are subscribed to Decent Book Store reading dispatches.' });
  } catch (err) {
    console.error('Newsletter subscribe error:', err);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

publicRouter.post('/newsletter/unsubscribe', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    db.prepare(`UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE lower(email) = lower(?)`).run(email);
    res.json({ ok: true, message: 'You have been unsubscribed.' });
  } catch (err) {
    console.error('Newsletter unsubscribe error:', err);
    res.status(500).json({ error: 'Unable to process unsubscribe request.' });
  }
});

publicRouter.post('/contact', (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (subject.length < 3) return res.status(400).json({ error: 'Please include a short subject.' });
    if (message.length < 10) return res.status(400).json({ error: 'Please enter a message of at least 10 characters.' });

    db.prepare(`INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)`).run(
      name,
      email,
      subject,
      message
    );

    createAdminNotification('contact', 'New Contact Inquiry', `${name} (${email}): ${subject}`);
    res.status(201).json({ ok: true, message: 'Thank you for reaching out. Your message has been received.' });
  } catch (err) {
    console.error('Contact error:', err);
    res.status(500).json({ error: 'Unable to send message right now.' });
  }
});

publicRouter.post('/orders', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const bookId = Number(req.body?.bookId);
    const quantity = Math.min(10, Math.max(1, Math.floor(Number(req.body?.quantity || 1))));
    const customerName = String(req.body?.customerName || '').trim();
    const customerEmail = String(req.body?.customerEmail || '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const deliveryAddress = String(req.body?.deliveryAddress || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const pincode = String(req.body?.pincode || '').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 400);

    if (!bookId || Number.isNaN(bookId)) {
      return res.status(400).json({ error: 'Please select a valid book to order.' });
    }
    if (customerName.length < 2) {
      return res.status(400).json({ error: 'Please enter the recipient full name.' });
    }
    if (!isValidEmail(customerEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email or Gmail address.' });
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (deliveryAddress.length < 8 || city.length < 2 || state.length < 2 || pincode.length < 5) {
      return res.status(400).json({ error: 'Please enter complete delivery address, city, state, and PIN code.' });
    }

    const bookRow = db.prepare(`SELECT id, title, price_inr, is_published FROM books WHERE id = ?`).get(bookId) as
      | { id: number; title: string; price_inr: number; is_published: number }
      | undefined;
    if (!bookRow || !bookRow.is_published) {
      return res.status(404).json({ error: 'This book is currently unavailable for ordering.' });
    }

    const unitPriceInr = Number(bookRow.price_inr || 399);
    const totalAmountInr = unitPriceInr * quantity;
    const orderNumber = `DBS-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const inserted = db
      .prepare(
        `INSERT INTO orders (
          order_number, book_id, book_title, quantity, unit_price_inr, total_amount_inr,
          payment_method, customer_name, customer_email, customer_phone,
          delivery_address, city, state, pincode, notes, status, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, 'COD', ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
      .run(
        orderNumber,
        bookRow.id,
        bookRow.title,
        quantity,
        unitPriceInr,
        totalAmountInr,
        customerName,
        customerEmail,
        customerPhone,
        deliveryAddress,
        city,
        state,
        pincode,
        notes,
        req.authUser?.id ?? null
      );

    const orderId = Number(inserted.lastInsertRowid);
    const callerGmailToken = typeof req.headers['x-gmail-token'] === 'string' ? req.headers['x-gmail-token'].trim() : '';

    const mailStatus = await dispatchCodOrderEmails(
      {
        orderNumber,
        bookTitle: bookRow.title,
        quantity,
        unitPriceInr,
        totalAmountInr,
        customerName,
        customerEmail,
        customerPhone,
        deliveryAddress,
        city,
        state,
        pincode,
        notes,
      },
      callerGmailToken || undefined
    );

    db.prepare(`UPDATE orders SET gmail_admin_status = ?, gmail_customer_status = ? WHERE id = ?`).run(
      mailStatus.adminStatus,
      mailStatus.customerStatus,
      orderId
    );

    const order = mapOrderRow(db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId));

    createAdminNotification(
      'order',
      `New COD Order: ${orderNumber}`,
      `${customerName} (${customerPhone}, ${customerEmail}) ordered ${quantity}x "${bookRow.title}" — Rs. ${totalAmountInr} (Cash on Delivery) to ${deliveryAddress}, ${city}, ${state} ${pincode}.`
    );

    emitLiveActivity({
      type: 'order',
      title: `New COD Order (${orderNumber})`,
      actor: customerEmail,
      detail: `${quantity}x ${bookRow.title} — ₹${totalAmountInr} COD`,
    });

    res.status(201).json({
      order,
      mailerConfigured: isServerMailerConfigured(),
    });
  } catch (err) {
    console.error('Place COD order error:', err);
    res.status(500).json({ error: 'Unable to place your Cash on Delivery order right now.' });
  }
});
