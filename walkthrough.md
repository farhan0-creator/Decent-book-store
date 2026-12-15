# Security Summary

**Reviewed Files**: 22 backend, configuration, and frontend auth/admin/commerce files
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Live Stream Token Exposure | `server/routes/adminRoutes.ts` | 49–90 | Long-lived admin session tokens could be passed in `?token=` query parameters on the SSE live stream endpoint, risking exposure in URL logs and browser history. | High | Fixed | Explicitly rejects `?token=` with HTTP `400` and issues short-lived (30s) single-use opaque tickets via `POST /api/admin/activity/ticket`. |
| Production Session Secret Guard | `server/auth.ts` | 21–33 | Falling back silently to an in-memory secret in production would invalidate sessions across restarts or risk misconfiguration. | High | Fixed | Enforced mandatory `SESSION_SECRET` on server boot (`server.ts:17`) when `NODE_ENV=production` (with warning if shorter than 32 characters). |
| Missing Session Revocation | `server/auth.ts` | 102–108, 235–270 | Changing/resetting passwords or suspending an account did not revoke existing signed session tokens before expiry. | High | Fixed | Added per-user `session_version` (`sv`) verification in `requireAuth` and `optionalAuth`, incremented atomically on password reset, password change, `logout-all`, and user suspension. |
| Unsafe Account Linking & Unverified OAuth | `server/routes/authRoutes.ts` | 427–435, 519–538, 617–624 | Unverified OAuth emails or incomplete Apple OAuth configurations needed strict server verification before linking or signing into existing accounts. | High | Fixed | Requires `email_verified === true` on both Google OAuth and Firebase lookups; blocks public admin registration/claims (`authRoutes.ts:90–95, 235–241`); returns explicit `503`/error when Apple credentials are unconfigured. |
| Single-Use Password Reset Lifecycle | `server/routes/authRoutes.ts` | 269–346 | Reset requests needed cryptographic token hashing, expiration, prior-token invalidation, and transactional session clearing. | Medium | Fixed | Stores only SHA-256 hashes of 32-byte random tokens in `password_resets`, invalidates prior unused tokens on re-request, enforces 30-minute expiry, marks tokens used inside a transaction, and rotates `session_version`. |
| Open Redirect & Unsafe Asset URLs | `server/security.ts` | 54–85 | Redirect targets and admin-entered image URLs needed strict validation to prevent off-site redirects or scriptable URL schemes. | Medium | Fixed | Added `sanitizeRedirectPath` (blocking `//`, backslashes, and external origins on OAuth callbacks) and `isSafeAssetUrl` (allowing only safe `/...` paths and `http:`/`https:` URLs on book/author/category saves). |
| Brute-Force Protection & Role Lock | `server/routes/authRoutes.ts` | 30–40, 73–105 | Repeated auth and reset attempts could brute-force passwords, and client payloads needed role enforcement. | Medium | Fixed | Added IP/route rate limiters (`authAttemptLimiter`, `resetRequestLimiter`, `orderLimiter`, `formSubmissionLimiter`) with `Retry-After`, and locked `/api/auth/register` to `role = 'user'`. |
| Revenue & Inventory Integrity | `server/commerce.ts` & `server/routes/publicRoutes.ts` | 37–84, 602–830 | Pending or cancelled COD orders could distort completed revenue or oversell limited stock across multi-book checkouts. | Medium | Fixed | Separated `deliveredRevenueInr` (completed sales only) from `pendingPipelineInr`; validated stock inside SQLite transactions (`POST /api/orders` & `POST /api/orders/batch`) and restored stock on cancellation (`adminRoutes.ts:1024–1032`). |
| Admin Order State & Catalog Deletion | `server/routes/adminRoutes.ts` | 607–620, 1018–1022 | Terminal orders (`delivered`/`cancelled`) could revert states, and books referenced by orders could fail or orphan history on delete. | Low | Fixed | Added forward-only state machine checks (`isValidOrderTransition`) and blocked deletion (`409 Conflict`) of books linked to historical orders. |
| External Configuration Dependencies | `.env.example` | 9–26 | Outbound SMTP password-reset emails and Sign in with Apple require external provider credentials not present in the local runtime. | Medium | Needs Follow-Up | Safe guards and `503`/clear messages are active; configure `SESSION_SECRET`, `GMAIL_USER`/`GMAIL_APP_PASSWORD` (or SMTP vars), and `APPLE_*` secrets before production deployment (see `DEPLOYMENT.md`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Browser Frame & Security Headers | `server/security.ts` | Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `CSP`, and disables `X-Powered-By` while omitting `X-Frame-Options` for iframe preview compatibility. |
| Cross-Origin Mutation Guard | `server/security.ts` | `verifyOriginForCookieMutations` verifies `Origin`/`Referer` host match on cookie-authenticated `POST`/`PUT`/`PATCH`/`DELETE` requests to `/api`. |
| Parameterized Database Queries | `server/routes/*.ts` | All SQLite reads and writes use bound positional parameters (`?`) with `WAL` mode, foreign keys enforced, and explicit transactions (`runInTransaction`). |
| Path-Confined File Uploads | `server/routes/adminRoutes.ts` | Base64 uploads are restricted to PNG/JPEG/WebP under 3 MB, written with random filenames, and verified against `UPLOAD_DIR_PATH + path.sep` before saving. |
| Admin Privilege Verification | `server/auth.ts` | Every `/api/admin/*` route passes through `requireAdmin`, checking both signed token validity, current `session_version`, `active` status, `admin` role, and primary admin email allowlist. |
| Dependency Audit (`bun audit`) | `bun.lock` / `package.json` | Ran read-only `bun audit`; unused 3D packages were removed. Remaining reported advisories (`@grpc/grpc-js` and `websocket-driver`) sit solely inside transitive unused Firebase compat sub-packages (`@firebase/firestore-compat` / `@firebase/database-compat`), not invoked by the app's Firebase Auth setup. |

---

## PoC Verification

### 1. Live Stream Query Token Exposure (`?token=` Blocked)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Token in URL Query String |
| Impact | High |
| Affected File | `server/routes/adminRoutes.ts:49-90` |
| Test Scenario | `GET /api/admin/activity/stream?token=fakejwt` |

#### How It Was Fixed
Removed support for reading session JWTs from `req.query.token` and introduced an authenticated `POST /api/admin/activity/ticket` route that mints 30-second single-use opaque stream tickets consumed immediately upon EventSource connection.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /api/admin/activity/stream?token=fakejwt` | Enters SSE handler (`server/routes/adminRoutes.ts:55`) |
| 2 | `if (req.query.token)` triggers immediately (`server/routes/adminRoutes.ts:56-58`) | Rejected with HTTP `400` (`Query token authentication is disabled. Request a stream ticket instead.`) |
| 3 | Valid admin flow calls `POST /api/admin/activity/ticket` via Bearer/cookie auth (`adminRoutes.ts:49-52`), then connects with `?ticket=<opaque>` which `consumeAdminSseTicket()` deletes on first read (`server/auth.ts:123-129`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Long-lived administrator session tokens are never accepted in or transmitted via SSE URL query strings.

---

### 2. Revoked & Suspended Sessions (`session_version` Enforcement)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Stale Session Token Persistence After Reset/Suspension |
| Impact | High |
| Affected File | `server/auth.ts:102-108, 235-276` |
| Test Scenario | Existing token used after password reset (`POST /api/auth/reset-password`), password change (`POST /api/me/change-password`), `POST /api/me/logout-all`, or admin suspension (`PATCH /api/admin/users/:id/status`) |

#### How It Was Fixed
Signed tokens embed the user's current `sv` (`session_version`). Sensitive account transitions atomically increment `users.session_version`, causing `isTokenVersionCurrent` to reject prior tokens.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Password reset completes (`server/routes/authRoutes.ts:328-334`) or admin suspends account (`adminRoutes.ts:382-384`) | `invalidateUserSessions(userId)` increments `session_version` in SQLite |
| 2 | Old Bearer/cookie token reaches `requireAuth` (`server/auth.ts:255-276`) | Signature checks out, user row is loaded |
| 3 | `isTokenVersionCurrent(payload, user)` compares `tokenSv === dbSv` (`server/auth.ts:235-239, 268-270`) | Returns `401 Session has been invalidated. Please sign in again.` |

#### Conclusion
**Fix Verified** - Previously issued session tokens immediately stop working when passwords change, sessions are logged out globally, or accounts are suspended.

---

### 3. Registration Privilege Escalation & Admin Endpoint Access

#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Supplied Role Escalation & Unauthenticated Admin Access |
| Impact | High |
| Affected File | `server/routes/authRoutes.ts:73-105` & `server/routes/adminRoutes.ts:92` |
| Test Scenario | `POST /api/auth/register` with `"role":"admin"` and unauthenticated `GET /api/admin/overview` |

#### How It Was Fixed
The registration handler ignores any client-supplied `role`, hardcodes `'user'`, blocks the reserved admin email from public registration, and gates all `/api/admin/*` routes behind `requireAdmin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated client calls `GET /api/admin/overview` | Hits `adminRouter.use(requireAdmin)` (`server/routes/adminRoutes.ts:92`) -> returns `401 Authentication required` |
| 2 | Public signup calls `POST /api/auth/register` with `{"role":"admin"}` | Enters `authRoutes.ts:73`; line `104` unconditionally assigns `const role = 'user'` and `sanitizeUser` checks `isEmailAllowlistedAdmin` |
| 3 | Response returns registered standard account with `role: "user"` (`201 Created`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Public sign-ups cannot elevate privileges, and administrative endpoints reject unauthenticated or non-allowlisted callers.

---

### 4. Transactional Order Validation & Invalid PIN Rejection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Order Price/Stock Tampering & Malformed Delivery Input |
| Impact | Medium |
| Affected File | `server/routes/publicRoutes.ts:536-667, 725-830` |
| Test Scenario | `POST /api/orders` with invalid 5-digit PIN `"00012"` or quantity exceeding available stock |

#### How It Was Fixed
Server-side validation rejects non-6-digit Indian PIN codes and invalid mobile numbers before opening a database transaction, then loads authoritative `price_inr` and `stock_count` from SQLite and decrements stock atomically.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Order payload with `"pincode": "00012"` enters `POST /api/orders` (`publicRoutes.ts:575`) | Passed to `validateCodCustomerDetails` (`publicRoutes.ts:536-565`) |
| 2 | `isValidIndianPincode("00012")` checks `/^[1-9]\d{5}$/` (`server/security.ts:107-109`) | Returns HTTP `400` (`Please enter a valid 6-digit Indian PIN code (e.g. 500023).`) |
| 3 | Valid checkout payloads execute `runInTransaction` checking `is_in_stock` and `stock_count >= quantity` (`publicRoutes.ts:602-667`) | Insufficient stock throws `409 Conflict` cleanly without partial inserts |

#### Conclusion
**Fix Verified** - Order totals are computed strictly from server catalog prices inside atomic transactions with stock protection and delivery input validation.
