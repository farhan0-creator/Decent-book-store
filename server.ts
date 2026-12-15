import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { getOAuthProviderStatus, getSessionSecret } from './server/auth.ts';
import { db, UPLOAD_DIR_PATH } from './server/db.ts';
import { isServerMailerConfigured } from './server/mailer.ts';
import { authRouter } from './server/routes/authRoutes.ts';
import { publicRouter } from './server/routes/publicRoutes.ts';
import { userRouter } from './server/routes/userRoutes.ts';
import { adminRouter } from './server/routes/adminRoutes.ts';
import { escapeXml, securityHeadersMiddleware, verifyOriginForCookieMutations } from './server/security.ts';

async function startServer() {
  // Validate persistent SESSION_SECRET requirement early on boot in production
  getSessionSecret();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Malformed JSON payload guard
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    return next(err);
  });

  // Protect cookie-authenticated state mutations against cross-origin POSTs
  app.use('/api', verifyOriginForCookieMutations);

  // Serve validated uploaded assets safely
  app.use('/uploads', express.static(UPLOAD_DIR_PATH));

  // Healthcheck (read-only status, never exposes secrets)
  app.get('/api/health', (_req, res) => {
    try {
      db.prepare('SELECT 1 as ok').get();
      const providers = getOAuthProviderStatus();
      res.json({
        ok: true,
        database: 'connected',
        uptimeSeconds: Math.floor(process.uptime()),
        mailerConfigured: isServerMailerConfigured(),
        oauth: {
          googleConfigured: providers.google.configured,
          appleConfigured: providers.apple.configured,
        },
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ ok: false, database: 'unavailable' });
    }
  });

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
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /library\nDisallow: /reset-password\nDisallow: /api/\nSitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml\n`
    );
  });

  // SEO: dynamic escaped sitemap.xml from database
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const staticRoutes = [
      '/',
      '/discover',
      '/categories',
      '/authors',
      '/collections',
      '/studio',
      '/recommendations',
      '/about',
      '/contact',
    ];

    const books = db.prepare(`SELECT slug, created_at FROM books WHERE is_published = 1`).all() as any[];
    const categories = db.prepare(`SELECT slug FROM categories`).all() as any[];
    const authors = db.prepare(`SELECT slug FROM authors`).all() as any[];
    const collections = db.prepare(`SELECT slug FROM collections WHERE is_published = 1`).all() as any[];

    const urls = [
      ...staticRoutes.map(
        (p) => `<url><loc>${escapeXml(`${baseUrl}${p}`)}</loc><changefreq>weekly</changefreq></url>`
      ),
      ...books.map((b) => {
        const lastmod = typeof b.created_at === 'string' && b.created_at ? `<lastmod>${escapeXml(b.created_at.slice(0, 10))}</lastmod>` : '';
        return `<url><loc>${escapeXml(`${baseUrl}/books/${b.slug}`)}</loc>${lastmod}<changefreq>weekly</changefreq></url>`;
      }),
      ...categories.map(
        (c) => `<url><loc>${escapeXml(`${baseUrl}/categories/${c.slug}`)}</loc><changefreq>weekly</changefreq></url>`
      ),
      ...authors.map(
        (a) => `<url><loc>${escapeXml(`${baseUrl}/authors/${a.slug}`)}</loc><changefreq>monthly</changefreq></url>`
      ),
      ...collections.map(
        (c) => `<url><loc>${escapeXml(`${baseUrl}/collections/${c.slug}`)}</loc><changefreq>weekly</changefreq></url>`
      ),
    ];

    res.type('application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
    );
  });

  // Fallback API error handler
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unexpected server error.' });
    }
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
