# Changelog

## Phase 1 – Security & Correctness Fixes
- Replaced real key placeholder in `frontend/.env.example` and expanded `backend/.env.example` with `GROQ_API_KEY`, `GROQ_MODEL`, `CORS_ORIGINS`, and dev-only `ALLOW_INSECURE_TLS` warning.
- Hardened `backend/server.js` with `helmet`, `CORS_ORIGINS` allow-list, `express-rate-limit` (120/min global, 20/min on `/api/ask` & `/api/transcribe`), scoped body limits (`1mb` global, `8mb` on `/api/transcribe`), and production error masking.
- Added `zod` validation (`backend/utils/validators.js`) across all routes.
- Updated `onlineLlm.js` to log the active Groq model once and auto-discover on `404`/`400`.
- Untracked `backend/offlineCache.json` via `.gitignore` and added `backend/offlineCache.sample.json`.

## Phase 2 – Backend Architecture Upgrades
- Rewrote `backend/utils/cache.js` with async `fs.promises`, atomic temp-file + rename writes, mutex write queue, and 20-city / 24h TTL multi-city caching.
- Replaced regex city extraction with whole-word geocoder verification (`backend/utils/cityResolver.js`).
- Added structured `pino` + `pino-http` logging (`backend/utils/logger.js`).
- Added anonymous `X-Session-Id` scoping (`frontend/src/utils/session.js`, `supabase/schema.sql`) and `GET /api/health`.

## Phase 3 – Disaster Alerts (USGS & GDACS)
- Added `backend/utils/disasters.js` and `GET /api/disasters` with USGS earthquake normalization, GDACS hazard ingestion, automated Tsunami Watch (screening), haversine distance filtering, and offline cache fallback.
- Integrated `DisasterPanel.jsx`, third tab on `AlertsPage.jsx`, Dashboard severe-event banner, `IndiaAlertMap.jsx` M>=5 earthquake markers, in-session push notifications, and 11-language strings.

## Phase 4 – Frontend Upgrades & PWA
- Added React `ErrorBoundary.jsx` around routes.
- Replaced manual `public/sw.js` with `vite-plugin-pwa` Workbox precaching, `StaleWhileRevalidate` runtime API caching, and `sonner` update-available toast.
- Completed dependency audit (`npm audit fix`) and kept major-version breaking packages pinned safely.

## Phase 5 – Testing & CI
- Added backend tests for `alerts.js`, `supertest` routes, `cache.js`, `cityResolver.js`, `validators.js`, and `disasters.js`.
- Added frontend Vitest + React Testing Library tests for `DisasterPanel` and `agroRules.js`.
- Added root `package.json` (`dev`, `test`, `build`) and `.github/workflows/ci.yml`.

## Phase 6 – Optional Features
- Added reference `MandiPage.jsx` (`/mandi`) and `GET /api/mandi` with 72h harvest guidance.
- Added optional Server-Sent Events (`stream: true`) and `crop` context to `POST /api/ask`.

## Phase 7 – Documentation
- Rewrote `README.md` with accurate architecture, setup, API reference, security notes, and disclaimers; added `CHANGELOG.md`.
