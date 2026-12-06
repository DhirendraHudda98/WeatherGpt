# WeatherGPT Repository Inventory (Step 1 – Discovery)

> **Evidence Note:** Every path, dependency, route, component, and variable listed below was verified directly in the repository. No `.env` values were read or printed.

---

## 1. Key Architecture Findings & Gaps (Prompt vs. Actual Code)

| Expected in Prompt | Actual Codebase Finding | Status / Gap |
|---|---|---|
| Next.js frontend | **React 18 + Vite 5** (`frontend/package.json`, `frontend/vite.config.js`) | **Gap / Stack Difference** |
| FastAPI (Python) backend | **Node.js + Express** (`backend/package.json`, `backend/server.js`) | **Gap / Stack Difference** |
| RAG + embeddings + vector store | **Not found in the code.** AI uses live/cached JSON prompt grounding (`backend/routes/ai.js`, `backend/utils/cityResolver.js`, `backend/utils/disasters.js`) with Groq Cloud + local Ollama `llama3.2:1b` fallback | **Gap** |
| `Mandi Bhav` page / `/api/mandi` | **Not found in the current code** (removed in commit `7321a02`) | **Gap** |
| Upstream repo `kumaran-is/weather-agent` comparison | Git history starts at `bb63dc5 Initial commit: WeatherGPT Agro-Intelligence full-stack platform...` with no upstream remote/commit history for `kumaran-is/weather-agent` | **Unknown (upstream history unavailable)** |
| Dashboard, Forecast, Air Quality, AI Assistant, Alerts | All present (`frontend/src/App.jsx`, `frontend/src/pages/`) plus **6-Month History & Spray Planner** (`/history`) and **Offline Status** (`/offline-status`) | **Verified** |
| Weather/AQI Map, Hindi TTS, Sun/Moon Theme Toggle | All present (`WeatherMap.jsx`, `IndiaAlertMap.jsx`, `window.speechSynthesis` in `Assistant.jsx`/`AlertCard.jsx`/`DisasterPanel.jsx`, `ThemeToggle.jsx`) | **Verified** |

---

## 2. Folder Tree (excluding `node_modules`, `dist`, `.git`)

```text
weathergpt/
├── .github/workflows/ci.yml
├── .gitignore
├── CHANGELOG.md
├── package.json
├── package-lock.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── offlineCache.json
│   ├── offlineCache.sample.json
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   ├── routes/
│   │   ├── ai.js
│   │   ├── disasters.js
│   │   └── weather.js
│   ├── tests/
│   │   ├── alerts-and-routes.test.mjs
│   │   ├── disasters.test.mjs
│   │   ├── phase1-validators.test.mjs
│   │   ├── phase2-architecture.test.mjs
│   │   └── phase6-mandi-and-sse.test.mjs
│   └── utils/
│       ├── alerts.js
│       ├── cache.js
│       ├── cityResolver.js
│       ├── disasters.js
│       ├── logger.js
│       ├── ollama.js
│       ├── onlineLlm.js
│       ├── supabase.js
│       └── validators.js
├── docs/
│   ├── REPORT.docx
│   ├── REPORT.md
│   └── screenshots/dashboard.png
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── public/
│   │   ├── manifest.webmanifest
│   │   └── weather-icon.svg
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── main.jsx
│   │   ├── setupTests.js
│   │   ├── components/
│   │   │   ├── AgroAdvisoryCard.jsx
│   │   │   ├── AgroPestWidget.jsx
│   │   │   ├── AirQualityCard.jsx
│   │   │   ├── AlertCard.jsx
│   │   │   ├── CitySearch.jsx
│   │   │   ├── DisasterPanel.jsx
│   │   │   ├── ErrorBoundary.jsx
│   │   │   ├── ForecastCard.jsx
│   │   │   ├── HourlyStrip.jsx
│   │   │   ├── IndiaAlertMap.jsx
│   │   │   ├── MiniSparkline.jsx
│   │   │   ├── Skeleton.jsx
│   │   │   ├── ThemeProvider.jsx
│   │   │   ├── ThemeToggle.jsx
│   │   │   ├── WeatherCard.jsx
│   │   │   ├── WeatherMap.jsx
│   │   │   ├── WeeklyForecastList.jsx
│   │   │   ├── Charts/WeatherCharts.jsx
│   │   │   └── ui/MagicPrimitives.jsx
│   │   ├── context/WeatherContext.jsx
│   │   ├── hooks/useWeatherMapData.js
│   │   ├── i18n/translations.js
│   │   ├── pages/
│   │   │   ├── AirQualityPage.jsx
│   │   │   ├── AlertsPage.jsx
│   │   │   ├── Assistant.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Forecast.jsx
│   │   │   ├── HistoryPage.jsx
│   │   │   └── OfflineStatusPage.jsx
│   │   └── utils/
│   │       ├── agroRules.js
│   │       ├── cn.js
│   │       ├── disasterRelevance.js
│   │       ├── session.js
│   │       └── weatherCodes.js
│   └── tests/
│       ├── agroRules.test.mjs
│       ├── AlertsUI.test.jsx
│       ├── dashboard.test.mjs
│       ├── disasterRelevance.test.mjs
│       └── theme-toggle.test.mjs
└── supabase/
    └── schema.sql
```

---

## 3. Dependencies & Scripts (`package.json`)

### Root (`package.json`)
- **Scripts:** `dev` (`concurrently` backend + frontend), `test` (`backend test && frontend test`), `build` (`frontend build`)
- **devDependencies:** `concurrently` (`^9.1.2`)

### Backend (`backend/package.json`)
- **Scripts:** `start` (`node server.js`), `dev` (`node --watch server.js`), `test` (`node --test tests/*.test.mjs`)
- **dependencies:** `@supabase/supabase-js`, `cors`, `dotenv`, `express`, `express-rate-limit`, `helmet`, `pino`, `pino-http`, `zod`
- **devDependencies:** `supertest`
- **Python `requirements.txt`:** Not found in the code (backend is Node.js ESM).

### Frontend (`frontend/package.json`)
- **Scripts:** `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`), `test` (`node --test tests/*.test.mjs && npx vitest run --passWithNoTests`)
- **dependencies:** `@tanstack/react-query`, `clsx`, `d3-geo`, `leaflet`, `lucide-react`, `motion`, `next-themes`, `react`, `react-dom`, `react-leaflet`, `react-markdown`, `react-router-dom`, `recharts`, `remark-gfm`, `sonner`, `tailwind-merge`
- **devDependencies:** `@testing-library/jest-dom`, `@testing-library/react`, `@vitejs/plugin-react`, `autoprefixer`, `jsdom`, `postcss`, `tailwindcss`, `vite`, `vite-plugin-pwa`, `vitest`

---

## 4. Frontend Routes, Pages, Components, Hooks & State

### Routes (`frontend/src/App.jsx`)
- `/` → `Dashboard`
- `/forecast` → `Forecast`
- `/history` → `HistoryPage`
- `/air-quality` → `AirQualityPage`
- `/assistant` → `Assistant`
- `/offline-status` → `OfflineStatusPage`
- `/alerts` → `AlertsPage` (tabs: `?tab=city`, `?tab=india`, `?tab=disasters`)

### State Stores & Hooks
- **Global Context:** `frontend/src/context/WeatherContext.jsx` (`city`, `recentCities`, `favoriteCities`, `forecastDays`, `weatherData`, `airQualityData`, `alerts`, `loading`, `error`, `isOffline`, `dataSource`, `lastUpdated`, `cacheStatus`, `units`, `language`, `selectedCrop`)
- **Query Cache:** `@tanstack/react-query` (`QueryClientProvider` in `frontend/src/main.jsx`; used in `DisasterPanel.jsx`)
- **Custom Hook:** `frontend/src/hooks/useWeatherMapData.js`
- **Theme State:** `next-themes` via `frontend/src/components/ThemeProvider.jsx`

### Components (`frontend/src/components/`)
`AgroAdvisoryCard.jsx`, `AgroPestWidget.jsx`, `AirQualityCard.jsx`, `AlertCard.jsx`, `CitySearch.jsx`, `DisasterPanel.jsx`, `ErrorBoundary.jsx`, `ForecastCard.jsx`, `HourlyStrip.jsx`, `IndiaAlertMap.jsx`, `MiniSparkline.jsx`, `Skeleton.jsx`, `ThemeProvider.jsx`, `ThemeToggle.jsx`, `WeatherCard.jsx`, `WeatherMap.jsx`, `WeeklyForecastList.jsx`, `Charts/WeatherCharts.jsx`, `ui/MagicPrimitives.jsx`.

---

## 5. Backend Routes, Services, Validators & Database Schema

### HTTP Endpoints
- `backend/server.js`:
  - `GET /` (API status & endpoint list)
  - `GET /api/health` (uptime, Ollama status, cache status, Groq/Supabase configured flags)
- `backend/routes/weather.js`:
  - `GET /api/search-city`
  - `GET /api/reverse-geocode`
  - `GET /api/air` (optional OpenWeatherMap Air Pollution)
  - `GET /api/weather`
  - `GET /api/air-quality`
  - `GET /api/cache-status`
  - `GET /api/history`
  - `GET /api/india-alerts`
- `backend/routes/disasters.js`:
  - `GET /api/disasters` (USGS earthquakes/tsunami + NDMA SACHET + Open-Meteo Flood)
- `backend/routes/ai.js`:
  - `POST /api/ask` (Groq Cloud → local Ollama `llama3.2:1b` fallback, supports SSE streaming & `crop` context)
  - `POST /api/transcribe` (Groq Whisper audio transcription)
  - `GET /api/chat-history` (Supabase per-session query history)
  - `GET /api/ai/status` (Ollama + Groq status)

### Services, Validators & Storage
- **Services (`backend/utils/`):** `alerts.js`, `cache.js`, `cityResolver.js`, `disasters.js`, `logger.js`, `ollama.js`, `onlineLlm.js`, `supabase.js`
- **Validators (`backend/utils/validators.js`):** Zod schemas (`coordsQuerySchema`, `weatherQuerySchema`, `searchCityQuerySchema`, `askBodySchema`, `transcribeBodySchema`, `chatHistoryQuerySchema`)
- **Offline Storage:** `backend/offlineCache.json` (runtime cache, sample in `backend/offlineCache.sample.json`)
- **Database (`supabase/schema.sql`):** PostgreSQL tables `user_queries` and `cached_forecasts` with RLS enabled.

---

## 6. Environment Variable Names (Values Omitted)
- **Backend (`backend/.env.example`):** `PORT`, `NODE_ENV`, `CORS_ORIGINS`, `OLLAMA_URL`, `OLLAMA_TAGS_URL`, `OFFLINE_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `ALLOW_INSECURE_TLS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OWM_KEY`, `CACHE_FILE_PATH` (used in `utils/cache.js`)
- **Frontend (`frontend/.env.example`):** `VITE_OWM_KEY`

---

## 7. Open Questions (Please Confirm Before Step 2)
1. **Tech Stack & AI Terminology:** Your prompt mentions *Next.js, FastAPI, and RAG + vector store*, while the actual code is **React + Vite (JSX)**, **Node.js/Express (ESM)**, and **prompt-grounded JSON context (no vector DB / RAG)**. Should the report document the **actual React + Vite + Express + Prompt-Grounding architecture** (noting the Gaps honestly per Rule 1)?
2. **Mandi Bhav Page:** `Mandi Bhav` (`/mandi` / `/api/mandi`) was removed in commit `7321a02`. Should it be listed strictly under **Gaps / Removed Features** instead of having a full page-by-page section?
3. **Title Page Placeholders:** What Student Name, Registration Number, Guide Name, Course, Institution, and Date should I use (or keep `[STUDENT_NAME]` / `[DATE]` placeholders)?
4. **Original vs. Added by Me:** Since `kumaran-is/weather-agent` is not in the git history (history starts at `bb63dc5`), is it okay to mark pre-`f0b1c62` baseline features (`bb63dc5`–`5ea1b7b`) as **Original / Baseline** and commits `f0b1c62`–`f189548` as **Modified / Added by me** (or mark baseline vs. `kumaran-is/weather-agent` as **Unknown**)?
