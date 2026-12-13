# CodeArena Zero-Budget Cloud Deployment Guide

This guide describes how to deploy CodeArena online for **₹0/month** with **no payment card** and **no dependency on your Windows 11 laptop**.

---

## 1. Target Architecture

- **Frontend**: **Cloudflare Pages** (React + Vite SPA, unlimited static bandwidth, always-on CDN, no card required)
- **Backend**: **Render Free Web Service** (Docker + Java 21 + Spring Boot 3.5.16, 512 MB RAM, no card required)
- **Database**: **TiDB Cloud Starter** (`codearena_db`, TLS `VERIFY_IDENTITY`, Flyway `V1`–`V5`, no card required)
- **Code Execution (OnlineCompiler.io / Judge0-Compatible API)**: Integrated in backend (`Judge0CodeExecutionEngine`) targeting `https://api.onlinecompiler.io/api/judge0`, **disabled by default** (`JUDGE0_ENABLED=false`) so `/api/problems/{slug}/run` and `/api/problems/{slug}/submit` cleanly return HTTP `503` until live execution is explicitly enabled and configured

---

## 2. Database Preparation (TiDB Cloud Starter)

1. Keep your existing `codearena_db` cluster and `V1`–`V5` schema.
2. In the **TiDB Cloud Console → Network Access / IP Access List**, verify that connections from Render's dynamic outbound IPs are permitted (typically `0.0.0.0/0` with `sslMode=VERIFY_IDENTITY` enforced).
3. Never hardcode database credentials in Git or `application.properties`.

---

## 3. Backend Deployment (Render Free Docker Web Service)

1. Push your repository to **GitHub** (verify `git status` contains zero `.env` files).
2. In **Render Dashboard → New + → Web Service**, connect your GitHub repository:
   - **Root Directory**: `backend`
   - **Runtime**: `Docker` (uses `backend/Dockerfile` with multi-stage Java 21 Alpine build, non-root user, and `MaxRAMPercentage=65.0` for 512 MB safety)
   - **Instance Type**: `Free` (512 MB RAM, 0.1 vCPU, sleeps after 15 minutes of inactivity)
   - **Health Check Path**: `/api/health`
3. Add **Environment Variables** in Render (see `backend/.env.example` for reference):
   - `DB_HOST`
   - `DB_PORT` (`4000`)
   - `DB_NAME` (`codearena_db`)
   - `DB_USERNAME`
   - `DB_PASSWORD`
   - `JWT_SECRET` *(generate a fresh random string of at least 32 characters for production)*
   - `JWT_EXPIRATION_MS` (`86400000`)
   - `CORS_ALLOWED_ORIGINS` *(update to your exact Cloudflare Pages URL, e.g., `https://codearena.pages.dev`, no trailing slash)*
   - `JUDGE0_ENABLED` (`false` — safe default; keep `false` unless live public execution is explicitly approved and verified)
   - `ONLINECOMPILER_BASE_URL` (`https://api.onlinecompiler.io/api/judge0`; fallback alias: `JUDGE0_BASE_URL`)
   - `ONLINECOMPILER_API_KEY` *(placeholder secret in Render; fallback alias: `JUDGE0_API_KEY`; never commit real API keys)*
   - `JUDGE0_API_KEY_HEADER` (`X-Auth-Token`, default header expected by OnlineCompiler.io)
   - **Optional Execution Guards & Bounds** *(defaults defined in `application.properties`)*:
     `JUDGE0_API_HOST_HEADER`, `JUDGE0_API_HOST`, `JUDGE0_CONNECT_TIMEOUT_MS` (`5000`), `JUDGE0_READ_TIMEOUT_MS` (`10000`), `JUDGE0_POLL_INTERVAL_MS` (`500`), `JUDGE0_MAX_POLL_ATTEMPTS` (`20`), `JUDGE0_MAX_EXECUTION_WALL_MS` (`45000`), `JUDGE0_MAX_FILE_SIZE_KB` (`1024`), `JUDGE0_MAX_OUTPUT_CHARS` (`8192`)
   - **Rate Limiting (Instance-Local Bucket4j, optional overrides)**:
     `RATE_LIMIT_ENABLED` (`true`), `RATE_LIMIT_TRUST_FORWARDED_HEADERS` (`false`), `RATE_LIMIT_MAX_BUCKETS` (`10000`),
     `RATE_LIMIT_LOGIN_CAPACITY` (`10`), `RATE_LIMIT_LOGIN_REFILL_TOKENS` (`10`), `RATE_LIMIT_LOGIN_PERIOD_SECONDS` (`60`),
     `RATE_LIMIT_REGISTER_CAPACITY` (`5`), `RATE_LIMIT_REGISTER_REFILL_TOKENS` (`5`), `RATE_LIMIT_REGISTER_PERIOD_SECONDS` (`300`),
     `RATE_LIMIT_RUN_CAPACITY` (`15`), `RATE_LIMIT_RUN_REFILL_TOKENS` (`15`), `RATE_LIMIT_RUN_PERIOD_SECONDS` (`60`),
     `RATE_LIMIT_SUBMIT_CAPACITY` (`6`), `RATE_LIMIT_SUBMIT_REFILL_TOKENS` (`6`), `RATE_LIMIT_SUBMIT_PERIOD_SECONDS` (`60`)
4. Deploy and verify:
   - `GET https://<your-backend>.onrender.com/api/health` returns `{"status":"UP","message":"CodeArena backend is running"}`
   - `GET https://<your-backend>.onrender.com/api/db-test` returns `codearena_db` and the TiDB version.

---

## 4. Frontend Deployment (Cloudflare Pages)

1. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select your GitHub repository:
   - **Root Directory** (Build path): `frontend`
   - **Build Command**: `npm run build`
   - **Build Output Directory**: `dist`
2. Add **Build Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-backend>.onrender.com` *(no trailing slash)*
3. `frontend/public/_redirects` (`/* /index.html 200`) is automatically copied to `dist/_redirects` so deep links (`/home`, `/subjects/dsa`, `/workspace/two-sum`, `/profile`) work on direct browser refreshes.
4. Deploy, copy your Cloudflare Pages HTTPS URL, and set it as `CORS_ALLOWED_ORIGINS` in Render.

---

## 5. Cold-Start Behavior & Known Limitations

- **Render Sleep**: After 15 minutes with no HTTP traffic, Render spins down the backend container. The next request triggers a 30–60 second cold wake-up. CodeArena's frontend automatically performs bounded `GET` retries and displays a *"Waking up cloud backend"* banner instead of failing immediately on the first timeout.
- **No Fake Code Execution**: With `JUDGE0_ENABLED=false`, `/api/problems/{slug}/run` and `/api/problems/{slug}/submit` return HTTP `503 Service Unavailable`. Do not enable `JUDGE0_ENABLED=true` until `ONLINECOMPILER_BASE_URL`, `ONLINECOMPILER_API_KEY`, and your free-tier OnlineCompiler.io quota/security posture are verified for production.
