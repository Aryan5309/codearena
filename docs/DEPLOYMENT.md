# CodeArena Production Deployment Guide

This guide describes how to deploy CodeArena publicly with:

- **Backend**: **Northflank** (Docker + Java 21 + Spring Boot 3.5.16)
- **Frontend**: **Cloudflare Pages** (React 19 + Vite 8 + Tailwind CSS 4 SPA)
- **Database**: **TiDB Cloud Starter** (`codearena_db`, TLS `VERIFY_IDENTITY`, Flyway `V1`–`V8`)
- **Code Execution (OnlineCompiler.io / Judge0-Compatible API)**: Integrated server-side (`Judge0CodeExecutionEngine`) targeting `https://api.onlinecompiler.io/api/judge0`, **disabled by default** (`JUDGE0_ENABLED=false`) so `/api/problems/{slug}/run` and `/api/problems/{slug}/submit` cleanly return HTTP `503` until live execution is explicitly approved, rotated, and verified.

---

## 1. Pre-Release Checklist

1. **DO NOT execute `V6__remove_verification_dummy_students.sql` against production TiDB** until both accounts (`'verify_1797066394'`, `'fe_int_1797066907'`) and the production Flyway migration state are explicitly verified as disposable.
2. **Treat any previously shared OnlineCompiler API key as exposed.** Rotate/revoke it in the OnlineCompiler dashboard and verify plan quotas/limits before enabling `JUDGE0_ENABLED=true`.
3. **Owner Legal Input Required:** Supply `VITE_MAINTAINER_NAME` and `VITE_GOVERNING_JURISDICTION` in Cloudflare Pages before public launch to replace the visible `[... — Owner Input Required]` review placeholders on `/privacy` and `/terms`.
4. Confirm no `.env` files, secrets, API keys, or local logs are staged for Git commit.
5. Confirm you have committed and pushed the audited release to `https://github.com/Aryan5309/codearena` (`main`).

---

## 2. Database Preparation (TiDB Cloud Starter)

1. Use your existing `codearena_db` database and allow Flyway to apply migrations `V1`–`V8` on startup (including `V7` admin/notifications/announcements and `V8` persistent `refresh_tokens`).
2. Never hardcode database credentials in Git, `application.properties`, or `VITE_` frontend variables.
3. Connection string enforced in `application.properties`:
   ```text
   jdbc:mysql://${DB_HOST}:${DB_PORT:4000}/${DB_NAME}?sslMode=VERIFY_IDENTITY&serverTimezone=UTC
   ```
4. In **TiDB Cloud Console → Network Access / IP Access List**, allow connections from your Northflank service's outbound egress IPs (or `0.0.0.0/0` only with TLS `sslMode=VERIFY_IDENTITY` and strong credentials if your Northflank plan uses dynamic egress IPs). Do **not** assume fixed Northflank egress IPs unless configured on your Northflank project.
5. Note: `spring.jpa.hibernate.ddl-auto=none` — Flyway manages all schema changes.

---

## 3. Backend Deployment (Northflank Docker Service)

1. In **Northflank → Create Service → Combined Service (Build & Deploy)**:
   - **Repository**: `https://github.com/Aryan5309/codearena`
   - **Branch**: `main`
   - **Build Type**: `Dockerfile`
   - **Dockerfile Location**: `backend/Dockerfile`
   - **Build Context**: `backend`
   - **Internal Application Port**: `8080` (matches `server.port=${PORT:${SERVER_PORT:8080}}`; Spring Boot binds to `0.0.0.0` by default)
   - **Health Check (Readiness / Liveness)**: HTTP `GET` `/api/health`
     - Expected response: HTTP `200` with `{"status":"UP","message":"CodeArena backend is running"}`
     - Do **not** use `/api/db-test` as a public health check; `/api/db-test` is restricted to `ROLE_ADMIN`.
2. Verify `backend/Dockerfile` settings (already configured):
   - Multi-stage Java 21 Alpine build (`maven:3.9-eclipse-temurin-21-alpine` → `eclipse-temurin:21-jre-alpine`)
   - Non-root user (`codearena`)
   - Container-aware JVM flags (`-XX:+UseContainerSupport -XX:MaxRAMPercentage=65.0 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError`)
3. **Never** set `SPRING_PROFILES_ACTIVE=dev` in production. Keep `LEADERBOARD_DEMO_ENABLED=false` so only genuine TiDB-registered students appear on `/api/leaderboard`.

### Required Backend Environment Variables

See `backend/.env.example` for reference (never commit real values):

| Variable | Production Value / Notes |
|---|---|
| `PORT` | Injected by Northflank (fallback `8080`) |
| `SERVER_PORT` | Optional fallback (`8080`) if `PORT` is unset |
| `DB_HOST` | TiDB Cloud cluster host |
| `DB_PORT` | `4000` |
| `DB_NAME` | `codearena_db` |
| `DB_USERNAME` | TiDB database username |
| `DB_PASSWORD` | TiDB database password (secret) |
| `JWT_SECRET` | Fresh random string, minimum 32 UTF-8 bytes (secret; startup fails if shorter) |
| `JWT_EXPIRATION_MS` | `900000` (15-minute access JWT held in frontend memory) |
| `REFRESH_TOKEN_EXPIRATION_MS` | `604800000` (7-day persistent refresh session) |
| `REFRESH_TOKEN_REMEMBER_ME_EXPIRATION_MS` | `2592000000` (30-day Remember Me refresh session) |
| `REFRESH_TOKEN_ROTATION_ENABLED` | `true` |
| `REFRESH_COOKIE_NAME` | `codearena_refresh_token` |
| `REFRESH_COOKIE_PATH` | `/api/auth` |
| `AUTH_COOKIE_SECURE` | `true` *(required for HTTPS production)* |
| `AUTH_COOKIE_SAME_SITE` | `None` *(required for cross-origin Cloudflare Pages → Northflank HTTPS)* |
| `AUTH_CSRF_HEADER_REQUIRED` | `true` *(enforces `X-Requested-With` + `Origin`/`Referer` checks on cookie endpoints)* |
| `CORS_ALLOWED_ORIGINS` | Exact Cloudflare Pages HTTPS origin, e.g. `https://codearena.pages.dev` *(no trailing slash)* |
| `LEADERBOARD_DEMO_ENABLED` | `false` *(must remain `false` in production)* |
| `JUDGE0_ENABLED` | `false` *(safe default; keep `false` until key rotation and provider verification are complete)* |
| `ONLINECOMPILER_BASE_URL` | `https://api.onlinecompiler.io/api/judge0` *(fallback alias: `JUDGE0_BASE_URL`)* |
| `ONLINECOMPILER_API_KEY` | Rotated OnlineCompiler API key *(secret; backend-only; exclusive env var for `judge0.api-key`)* |
| `JUDGE0_API_KEY_HEADER` | `X-Auth-Token` |
| `RATE_LIMIT_ENABLED` | `true` |
| `RATE_LIMIT_TRUST_FORWARDED_HEADERS` | `false` by default *(see Section 4 before enabling)* |
| `RATE_LIMIT_FORWARDED_HEADER_NAME` | `X-Forwarded-For` default; use `X-Envoy-External-Address` on Northflank public HTTP/S ingress |
| `RATE_LIMIT_TRUSTED_PROXIES` | Comma-separated trusted proxy IP/CIDR entries *(leave empty while forwarding trust is `false`)* |

**Flyway Migration Reference (`V1`–`V8`):**
- `V1__init_schema.sql` — `subjects`, `problems`, `test_cases`
- `V2__seed_subjects.sql` — 11 initial subjects
- `V3__seed_initial_problems.sql` — 10 initial problems (5 DSA, 5 Java), 10 sample + 20 hidden test cases
- `V4__create_users_table.sql` — `users` table (`STUDENT` / `ADMIN` role check)
- `V5__create_submissions_table.sql` — `submissions`, `user_problem_solves` with composite owner FK & XP constraints
- `V6__remove_verification_dummy_students.sql` — deletes `'verify_1797066394'` and `'fe_int_1797066907'` *(DO NOT run against production until both accounts are confirmed disposable)*
- `V7__stage14_admin_notifications_announcements.sql` — admin/notification/announcement columns & tables (`announcements`, `notifications`, `admin_audit_logs`)
- `V8__create_refresh_tokens_table.sql` — persistent `refresh_tokens` table for rotation & revocation

Optional rate-limit and execution tuning variables (`RATE_LIMIT_LOGIN_*`, `RATE_LIMIT_REGISTER_*`, `RATE_LIMIT_RUN_*`, `RATE_LIMIT_SUBMIT_*`, `RATE_LIMIT_MAX_BUCKETS`, `JUDGE0_*_TIMEOUT_MS`, `JUDGE0_MAX_*`) keep safe defaults in `application.properties`.

---

## 4. Trusted Proxy & Rate-Limiting Configuration (Security-Critical)

CodeArena's `ClientIpResolver` **fails closed**: forwarding headers are **completely ignored** unless **both** of these conditions are true:

1. `RATE_LIMIT_TRUST_FORWARDED_HEADERS=true`, **and**
2. `request.getRemoteAddr()` matches an explicitly configured IP or CIDR in `RATE_LIMIT_TRUSTED_PROXIES`.

### Northflank Ingress Header Behavior

Per Northflank's networking documentation for public HTTP/S ingress:

- **`X-Envoy-External-Address`** (**recommended on Northflank**): Overwritten by Northflank's Envoy ingress with the connecting client's IP address, replacing any client-supplied value.
- **`X-Forwarded-For`**: Preserves any pre-existing client-supplied entries and **appends** the connecting client IP to the right. Because the leftmost value is spoofable, `ClientIpResolver` walks `X-Forwarded-For` **right-to-left**, skips configured trusted proxies, rejects malformed entries, and returns the first untrusted valid numeric IP.

### What Must Be Verified Before Enabling Forwarding Trust

Do **not** invent or blindly guess Northflank's internal proxy peer IP/CIDR. Before flipping `RATE_LIMIT_TRUST_FORWARDED_HEADERS=true`:

1. Deploy the backend with `RATE_LIMIT_TRUST_FORWARDED_HEADERS=false` (safe default).
2. Inspect the actual `remoteAddr` observed by the container from Northflank's ingress (via platform networking configuration or temporary safe diagnostic inspection — never log auth tokens/cookies).
3. Configure **only** that verified proxy IP/CIDR in `RATE_LIMIT_TRUSTED_PROXIES` and set:
   ```text
   RATE_LIMIT_TRUST_FORWARDED_HEADERS=true
   RATE_LIMIT_FORWARDED_HEADER_NAME=X-Envoy-External-Address
   ```
   *(If you put an additional CDN/proxy in front of Northflank, verify the trust chain end-to-end before switching to `X-Forwarded-For`.)*
4. While `RATE_LIMIT_TRUST_FORWARDED_HEADERS=false`, all clients arriving via the same ingress proxy share one IP bucket for `/api/auth/login` (`10/60s`) and `/api/auth/register` (`5/300s`). Authenticated `/run` and `/submit` limits are keyed per user and are unaffected.

Note: Rate-limit buckets are stored in JVM memory (`ConcurrentHashMap`, capped at `10000` buckets), suitable for a single Northflank replica. Multi-replica horizontal scaling requires a distributed store (e.g. Redis or JDBC).

---

## 5. Frontend Deployment (Cloudflare Pages)

1. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, connect `https://github.com/Aryan5309/codearena`:
   - **Production Branch**: `main`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Build Output Directory**: `dist`
2. Add **Build Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-northflank-service-domain>` *(required; exact HTTPS origin, no trailing slash)*
   - Production builds **fail fast** if `VITE_API_BASE_URL` is missing, malformed, non-HTTP(S), or contains credentials/query/hash.
3. Optional legal/contact metadata build variables (never put secrets in `VITE_*`):
   - `VITE_MAINTAINER_EMAIL` *(defaults to configured maintainer email)*
   - `VITE_MAINTAINER_NAME` *(required before launch to replace visible `[Project Owner / Maintainer Name — Owner Input Required]` placeholder)*
   - `VITE_GOVERNING_JURISDICTION` *(required before launch to replace visible `[Owner Jurisdiction — Owner Input Required]` placeholder)*
   - `VITE_REPOSITORY_URL` *(defaults to `https://github.com/Aryan5309/codearena`)*
   - `VITE_ISSUES_URL` *(defaults to `https://github.com/Aryan5309/codearena/issues`)*
4. `frontend/public/_redirects` (`/* /index.html 200`) is copied automatically to `dist/_redirects` so deep links (`/home`, `/subjects/dsa`, `/workspace/two-sum`, `/profile`, `/privacy`, `/terms`, `/contact`, `/faq`, `/admin/*`) work on direct refresh.
5. After Cloudflare Pages issues your HTTPS domain, set that exact origin (no trailing slash) in Northflank's `CORS_ALLOWED_ORIGINS`.

---

## 6. Post-Deployment Verification & Release Procedure

1. Push the audited release commit to `main` on `https://github.com/Aryan5309/codearena`.
2. Deploy Northflank backend first; verify:
   - `GET https://<backend>/api/health` returns HTTP `200` `{"status":"UP","message":"CodeArena backend is running"}`.
   - `GET https://<backend>/api/db-test` returns HTTP `401` when unauthenticated and HTTP `403` for a `STUDENT` token.
   - `GET https://<backend>/api/leaderboard` contains zero demo profiles.
3. Deploy Cloudflare Pages frontend with `VITE_API_BASE_URL` set.
4. Set Northflank `CORS_ALLOWED_ORIGINS` to the exact Cloudflare Pages HTTPS origin and redeploy/restart.
5. Smoke-test end-to-end: registration, login (with and without Remember Me), reload persistence, cross-tab logout, subject catalogue, `/home#domains` mobile navigation, legal footer links, and admin dashboard access (`ROLE_ADMIN` promoted in TiDB via SQL, never via public sign-up).
6. Keep `JUDGE0_ENABLED=false` until OnlineCompiler key rotation, free/paid plan quotas, and all 5 languages (`Java`, `C`, `C++`, `Python`, `JavaScript`) are verified live.
