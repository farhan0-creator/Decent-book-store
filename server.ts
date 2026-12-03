import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { db, UPLOAD_DIR_PATH } from './server/db.ts';
import { authRouter } from './server/routes/authRoutes.ts';
import { publicRouter } from './server/routes/publicRoutes.ts';
import { userRouter } from './server/routes/userRoutes.ts';
import { adminRouter } from './server/routes/adminRoutes.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve validated uploaded assets safely
  app.use('/uploads', express.static(UPLOAD_DIR_PATH));

  // API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', userRouter);
  app.use('/api', publicRouter);

  // SEO: robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml\n`
    );
  });

  // SEO: dynamic sitemap.xml from database
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const staticRoutes = [
      '/',
      '/discover',
      '/categories',
      '/authors',
      '/collections',
      '/recommendations',
      '/about',
      '/contact',
    ];

    const books = db.prepare(`SELECT slug, created_at FROM books WHERE is_published = 1`).all() as any[];
    const categories = db.prepare(`SELECT slug FROM categories`).all() as any[];
    const authors = db.prepare(`SELECT slug FROM authors`).all() as any[];
    const collections = db.prepare(`SELECT slug FROM collections WHERE is_published = 1`).all() as any[];

    const urls = [
      ...staticRoutes.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...books.map((b) => `<url><loc>${baseUrl}/books/${b.slug}</loc><changefreq>weekly</changefreq></url>`),
      ...categories.map((c) => `<url><loc>${baseUrl}/categories/${c.slug}</loc><changefreq>weekly</changefreq></url>`),
      ...authors.map((a) => `<url><loc>${baseUrl}/authors/${a.slug}</loc><changefreq>monthly</changefreq></url>`),
      ...collections.map((c) => `<url><loc>${baseUrl}/collections/${c.slug}</loc><changefreq>weekly</changefreq></url>`),
    ];

    res.type('application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Decent Book Store server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
