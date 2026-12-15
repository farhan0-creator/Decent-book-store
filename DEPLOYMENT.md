# Deployment & Operations Guide — Decent Book Store

## 1. Runtime & System Requirements
- **Node.js**: `>= 22.5.0` (uses built-in `node:sqlite` with WAL mode enabled).
- **Persistent Storage**: Mount a persistent volume on `./data/` (`decent_bookstore.db`, `uploads/`, and `backups/`).
- **Port**: `3000` (`PORT` defaults to `3000`).

---

## 2. Environment Variables
Set these in your production environment before starting `npm start`:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `NODE_ENV` | Yes | Set to `production` to enforce strict session secrets and secure cookie attributes. |
| `SESSION_SECRET` | Yes (prod) | Strong random secret (min 32+ chars) for signing auth tokens. Boot refuses ephemeral secrets in production. |
| `APP_URL` | Yes | Public canonical URL (e.g. `https://decentbookstore.in`), used for OAuth callbacks, password reset links, CSRF origin checks, and sitemaps. |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Recommended | Enables unattended customer & admin email delivery for COD orders, status updates, password resets, newsletters, and contact inquiries. Alternative: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Enables standalone server-side Google OAuth 2.0 flow (Firebase web popup Google sign-in is separately configured via `src/utils/firebaseClient.ts`). |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Optional | Enables Sign in with Apple OAuth 2.0 when fully provisioned in Apple Developer & Firebase Authentication. |
| `ADMIN_INITIAL_PASSWORD` | Optional | Optional bootstrap password for exclusive primary owner `mohammednizam7290@gmail.com` if initializing a fresh database. |

---

## 3. Build & Start Commands
```bash
npm install
npm test
npm run lint
npm run build
NODE_ENV=production npm start
```

Verify health after startup:
```bash
curl -s http://localhost:3000/api/health
```

---

## 4. Database Backups & Safe Recovery
The database uses SQLite WAL mode (`data/decent_bookstore.db`). Never copy a live `.db` file manually with `cp` while writes are occurring unless you use SQLite's hot snapshot API.

### Automated CLI Backup
Create a consistent hot backup using SQLite `VACUUM INTO` (retains the latest 10 snapshots in `data/backups/`):
```bash
npx tsx server/backup.ts
```

### In-App Admin Backup
Sign in to `/admin` as `mohammednizam7290@gmail.com` and click **Create DB Backup** on the Overview card (`POST /api/admin/backup`).

### Restoring from a Snapshot
1. Stop the Node server cleanly.
2. Move `data/decent_bookstore.db`, `data/decent_bookstore.db-wal`, and `data/decent_bookstore.db-shm` to a safety folder.
3. Copy the verified snapshot from `data/backups/decent_bookstore-<timestamp>.db` to `data/decent_bookstore.db`.
4. Start the server (`npm start`).
