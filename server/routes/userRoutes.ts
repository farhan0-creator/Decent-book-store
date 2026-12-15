import { Router } from 'express';
import { db } from '../db.ts';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  type DbUserRow,
  hashPassword,
  invalidateUserSessions,
  logAuthEvent,
  requireAuth,
  sanitizeUser,
  setSessionCookie,
  signAuthToken,
  verifyPassword,
} from '../auth.ts';
import { mapBookRow } from '../mappers.ts';
import { emitLiveActivity } from '../realtime.ts';
import { isValidPasswordInput } from '../security.ts';

export const userRouter = Router();

userRouter.use('/me', requireAuth);
userRouter.use('/library', requireAuth);

const BOOK_SELECT = `
  SELECT b.*, a.name AS author_name, a.slug AS author_slug,
         c.name AS category_name, c.slug AS category_slug
  FROM books b
  JOIN authors a ON b.author_id = a.id
  JOIN categories c ON b.category_id = c.id
`;

userRouter.get('/me', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

userRouter.patch('/me', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const fullName = String(req.body?.fullName || req.authUser!.fullName).trim().slice(0, 120);
    const preferences = req.body?.preferences ?? req.authUser!.preferences;

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }

    db.prepare(`UPDATE users SET full_name = ?, preferences_json = ? WHERE id = ?`).run(
      fullName,
      JSON.stringify(preferences || {}),
      userId
    );

    const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as unknown as DbUserRow;
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

userRouter.post('/me/change-password', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    const pwCheck = isValidPasswordInput(newPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.message });
    }

    const row = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as unknown as DbUserRow;
    if (row.password_hash && !verifyPassword(currentPassword, row.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = hashPassword(newPassword);
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(newHash, userId);
    const nextSv = invalidateUserSessions(userId);
    const updatedUser = sanitizeUser(row);
    const nextToken = signAuthToken({
      uid: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      sv: nextSv,
    });
    setSessionCookie(req, res, nextToken);
    logAuthEvent(updatedUser.email, updatedUser.provider, 'password_change', 'success', userId, 'Password changed and sessions rotated');

    res.json({ ok: true, token: nextToken, message: 'Password updated and other sessions signed out.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

userRouter.post('/me/logout-all', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    invalidateUserSessions(userId);
    clearSessionCookie(req, res);
    logAuthEvent(req.authUser!.email, req.authUser!.provider, 'logout', 'success', userId, 'All active sessions invalidated');
    res.json({ ok: true });
  } catch (err) {
    console.error('Logout-all error:', err);
    res.status(500).json({ error: 'Failed to sign out of all sessions.' });
  }
});

userRouter.get('/library', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const savedRows = db
      .prepare(
        `SELECT sb.book_id, sb.status, sb.note, sb.saved_at,
                b.*, a.name AS author_name, a.slug AS author_slug,
                c.name AS category_name, c.slug AS category_slug
         FROM saved_books sb
         JOIN books b ON b.id = sb.book_id
         JOIN authors a ON b.author_id = a.id
         JOIN categories c ON b.category_id = c.id
         WHERE sb.user_id = ? AND b.is_published = 1
         ORDER BY sb.saved_at DESC`
      )
      .all(userId);

    const savedBooks = savedRows.map((r: any) => ({
      bookId: r.book_id,
      status: r.status,
      note: r.note || '',
      savedAt: r.saved_at,
      book: mapBookRow(r),
    }));

    const listsRaw = db
      .prepare(`SELECT * FROM reading_lists WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId) as any[];

    const readingLists = listsRaw.map((l) => {
      const books = db
        .prepare(
          `${BOOK_SELECT}
           JOIN reading_list_books rlb ON rlb.book_id = b.id
           WHERE rlb.reading_list_id = ? AND b.is_published = 1
           ORDER BY rlb.added_at DESC`
        )
        .all(l.id)
        .map(mapBookRow);

      return {
        id: l.id,
        name: l.name,
        description: l.description || '',
        createdAt: l.created_at,
        books,
      };
    });

    res.json({ savedBooks, readingLists });
  } catch (err) {
    console.error('Library fetch error:', err);
    res.status(500).json({ error: 'Failed to load library.' });
  }
});

userRouter.post('/library/save', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const bookId = Number(req.body?.bookId);
    const status = req.body?.status === 'interested' ? 'interested' : 'saved';
    const note = String(req.body?.note || '').slice(0, 1000);

    const book = db.prepare(`SELECT id, title FROM books WHERE id = ? AND is_published = 1`).get(bookId) as
      | { id: number; title: string }
      | undefined;
    if (!book) {
      return res.status(404).json({ error: 'Book not found.' });
    }

    db.prepare(
      `INSERT INTO saved_books (user_id, book_id, status, note, saved_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, book_id) DO UPDATE SET status = excluded.status, note = excluded.note`
    ).run(userId, bookId, status, note);

    db.prepare(
      `INSERT INTO analytics_events (visitor_id, user_id, event_type, target_type, target_id, target_label, path)
       VALUES (?, ?, 'book_save', 'book', ?, ?, '/library')`
    ).run(`user-${userId}`, userId, book.id, book.title);

    emitLiveActivity({
      type: 'book_save',
      title: 'Book saved to library',
      actor: req.authUser!.email,
      detail: `${book.title} (${status})`,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Save book error:', err);
    res.status(500).json({ error: 'Failed to save book.' });
  }
});

userRouter.delete('/library/save/:bookId', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const bookId = Number(req.params.bookId);
    db.prepare(`DELETE FROM saved_books WHERE user_id = ? AND book_id = ?`).run(userId, bookId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Remove saved book error:', err);
    res.status(500).json({ error: 'Failed to remove book from library.' });
  }
});

userRouter.post('/library/sync', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const upsert = db.prepare(
      `INSERT INTO saved_books (user_id, book_id, status, note, saved_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, book_id) DO NOTHING`
    );

    for (const item of items.slice(0, 100)) {
      const bookId = Number(item?.bookId);
      if (!Number.isInteger(bookId) || bookId <= 0) continue;
      const exists = db.prepare(`SELECT id FROM books WHERE id = ?`).get(bookId);
      if (!exists) continue;
      const status = item?.status === 'interested' ? 'interested' : 'saved';
      const note = String(item?.note || '').slice(0, 1000);
      upsert.run(userId, bookId, status, note);
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Sync library error:', err);
    res.status(500).json({ error: 'Failed to sync library.' });
  }
});

userRouter.post('/library/lists', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    if (name.length < 2) {
      return res.status(400).json({ error: 'Reading list name must be at least 2 characters.' });
    }

    const result = db
      .prepare(`INSERT INTO reading_lists (user_id, name, description) VALUES (?, ?, ?)`)
      .run(userId, name, description);

    emitLiveActivity({
      type: 'collection_create',
      title: 'Personal reading list created',
      actor: req.authUser!.email,
      detail: name,
    });

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      name,
      description,
      books: [],
    });
  } catch (err) {
    console.error('Create reading list error:', err);
    res.status(500).json({ error: 'Failed to create reading list.' });
  }
});

userRouter.post('/library/lists/:listId/books', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const listId = Number(req.params.listId);
    const bookId = Number(req.body?.bookId);

    const list = db.prepare(`SELECT id FROM reading_lists WHERE id = ? AND user_id = ?`).get(listId, userId);
    if (!list) return res.status(404).json({ error: 'Reading list not found.' });

    const book = db.prepare(`SELECT id FROM books WHERE id = ?`).get(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found.' });

    db.prepare(`INSERT OR IGNORE INTO reading_list_books (reading_list_id, book_id) VALUES (?, ?)`).run(listId, bookId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Add book to list error:', err);
    res.status(500).json({ error: 'Failed to add book to list.' });
  }
});

userRouter.delete('/library/lists/:listId/books/:bookId', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const listId = Number(req.params.listId);
    const bookId = Number(req.params.bookId);

    const list = db.prepare(`SELECT id FROM reading_lists WHERE id = ? AND user_id = ?`).get(listId, userId);
    if (!list) return res.status(404).json({ error: 'Reading list not found.' });

    db.prepare(`DELETE FROM reading_list_books WHERE reading_list_id = ? AND book_id = ?`).run(listId, bookId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Remove book from list error:', err);
    res.status(500).json({ error: 'Failed to remove book from list.' });
  }
});

userRouter.delete('/library/lists/:listId', (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const listId = Number(req.params.listId);
    db.prepare(`DELETE FROM reading_lists WHERE id = ? AND user_id = ?`).run(listId, userId);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete reading list error:', err);
    res.status(500).json({ error: 'Failed to delete reading list.' });
  }
});
