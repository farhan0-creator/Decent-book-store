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
import { injectSeoIntoHtml, resolveRequestOrigin, resolveSeoSnapshot } from './server/seo.ts';
import { DISCOVERY_GUIDES } from './src/data/brandKnowledge.ts';

function isHtmlPageRequest(req: Request): boolean {
  if (req.method !== 'GET') return false;
  const reqPath = req.path || '/';
  if (
    reqPath.startsWith('/api') ||
    reqPath.startsWith('/uploads') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/node_modules/')
  ) {
    return false;
  }
  if (/\.[a-z0-9]{1,8}$/i.test(reqPath)) {
    return false;
  }
  const accept = String(req.headers.accept || '');
  return accept.includes('text/html') || accept.includes('*/*') || accept === '';
}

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

  // SEO: robots.txt (keeps JS/CSS crawlable while blocking admin/private/parameterized duplicates)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestOrigin(req);
    res.type('text/plain');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /src/',
        'Allow: /assets/',
        'Disallow: /admin',
        'Disallow: /account',
        'Disallow: /library',
        'Disallow: /reset-password',
        'Disallow: /api/',
        'Disallow: /discover?*',
        `Sitemap: ${baseUrl}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  // SEO: dynamic escaped sitemap.xml from database + editorial guides + trust policies
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveRequestOrigin(req);
    const staticRoutes = [
      '/',
      '/discover',
      '/categories',
      '/authors',
      '/collections',
      '/guides',
      '/studio',
      '/recommendations',
      '/about',
      '/contact',
      '/privacy-policy',
      '/terms',
      '/shipping-and-cod-policy',
    ];

    const books = db.prepare(`SELECT slug, created_at FROM books WHERE is_published = 1`).all() as any[];
    const categories = db.prepare(`SELECT slug FROM categories`).all() as any[];
    const authors = db.prepare(`SELECT slug FROM authors`).all() as any[];
    const collections = db.prepare(`SELECT slug FROM collections WHERE is_published = 1`).all() as any[];

    const urls = [
      ...staticRoutes.map(
        (p) => `<url><loc>${escapeXml(`${baseUrl}${p}`)}</loc><changefreq>${p === '/' ? 'daily' : 'weekly'}</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`
      ),
      ...DISCOVERY_GUIDES.map(
        (g) => `<url><loc>${escapeXml(`${baseUrl}/guides/${g.slug}`)}</loc><lastmod>${escapeXml(g.publishedDate)}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`
      ),
      ...books.map((b) => {
        const lastmod =
          typeof b.created_at === 'string' && b.created_at
            ? `<lastmod>${escapeXml(b.created_at.slice(0, 10))}</lastmod>`
            : '';
        return `<url><loc>${escapeXml(`${baseUrl}/books/${b.slug}`)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.9</priority></url>`;
      }),
      ...categories.map(
        (c) => `<url><loc>${escapeXml(`${baseUrl}/categories/${c.slug}`)}</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>`
      ),
      ...authors.map(
        (a) => `<url><loc>${escapeXml(`${baseUrl}/authors/${a.slug}`)}</loc><changefreq>monthly</changefreq><priority>0.75</priority></url>`
      ),
      ...collections.map(
        (c) => `<url><loc>${escapeXml(`${baseUrl}/collections/${c.slug}`)}</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>`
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
      appType: 'custom',
    });

    // Render route-specific SEO tags & semantic HTML snapshot for document requests in dev
    app.get('*', async (req, res, next) => {
      if (!isHtmlPageRequest(req)) {
        return next();
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const origin = resolveRequestOrigin(req);
        const hasQuery = Object.keys(req.query || {}).length > 0;
        const snapshot = resolveSeoSnapshot(req.path, origin, hasQuery);
        const finalHtml = injectSeoIntoHtml(transformed, snapshot, origin);
        res.status(snapshot.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const indexHtmlPath = path.resolve(distPath, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) {
        return res.status(404).send('Build output missing');
      }
      const rawHtml = fs.readFileSync(indexHtmlPath, 'utf8');
      const origin = resolveRequestOrigin(req);
      const hasQuery = Object.keys(req.query || {}).length > 0;
      const snapshot = resolveSeoSnapshot(req.path, origin, hasQuery);
      const finalHtml = injectSeoIntoHtml(rawHtml, snapshot, origin);
      return res.status(snapshot.statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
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
