# 🌾 WeatherGPT — Offline-First AI Weather & Agro Advisory System

> **100% Software-Based AI Weather Intelligence & Agricultural Advisory Platform**  
> Works seamlessly both **Online** (live Open-Meteo Forecasts, 6-Month Archive, Air Quality & Cloud LLM) and **Offline** (automatic fallback to `backend/offlineCache.json` + local **Ollama `llama3.2:1b`** inference). No ESP32, Arduino, or physical hardware required.

---

## ✨ Key Features

* **🌐 Hybrid Online-First + Offline-Fallback Architecture**
  - Uses live **Open-Meteo** APIs & **Groq Cloud LLM** when connected, and seamlessly falls back to `backend/offlineCache.json` + local **Ollama (`llama3.2:1b`)** when offline.
* **🇮🇳 Whole-India Weather Alerts (`GET /api/india-alerts`)**
  - Monitors **18 agro-climatic hubs** across 6 Indian regions with IMD-style color-coded alerts (**Red/Severe**, **Orange/High**, **Yellow/Moderate**, **Green/Safe**) including **Thunderstorm/Lightning**, **Frost/Cold Wave**, **Dense Fog**, **Heat-Index Stress**, **Heavy Rain**, **Strong Wind**, and **Dry-Spell/ET0**.
  - Click any city card to inspect full location coordinates, live metrics, and all active alert descriptions.
* **📊 Last 6 Months Seasonal Trends & 24-Hour Spray Planner (`/history`)**
  - Fetches 180-day historical climate data from Open-Meteo Archive (`GET /api/history`), renders monthly rainfall/temperature Recharts, enriches AI context, and includes a **24-Hour Crop Spray Planner** (`SAFE` / `CAUTION` / `AVOID`) + **Print/PDF Report**.
* **🗺️ Live Weather & Air Quality Map (`/air-quality` & Dashboard)**
  - Interactive React-Leaflet map over OpenStreetMap with Open-Meteo live telemetry, NO₂-coded air-quality circle, and optional OpenWeatherMap tile overlays (`VITE_OWM_KEY`).
* **🗣️ 11 Indian Languages + Voice Input & Audio Output**
  - Global `🌐` language switcher supporting **English, Hindi, Tamil, Odia, Bengali, Marathi, Telugu, Gujarati, Punjabi, Kannada, and Malayalam** across UI, AI Assistant, Web Speech mic (`STT`), and `🔊 Listen` / `Auto-Read` (`TTS`).
* **📱 Progressive Web App (PWA) & 3D Glassmorphism Bento UI**
  - Installable standalone web app (`manifest.webmanifest` + `sw.js`) with code-split React routes and persistent AI chat history.
* **🌗 Dark & Light Theme (`next-themes` + CSS Variables)**
  - **How it works**: [ThemeProvider.jsx](frontend/src/components/ThemeProvider.jsx) wraps `next-themes` (`attribute="data-theme"`, `defaultTheme="system"`, `enableSystem`, `enableColorScheme`, `storageKey="theme"`) and syncs `<meta name="theme-color">` (`#070b14` dark / `#f4f6fb` light). [ThemeToggle.jsx](frontend/src/components/ThemeToggle.jsx) renders a `68×34px` Sun/Moon pill switch animated with `motion/react`, a View Transitions circular `clip-path` reveal (`600ms`), and a `"D"` keyboard shortcut (ignored in form inputs).
  - **Adding a new color variable**: Define the dark default under `:root, [data-theme="dark"]` and the light override under `[data-theme="light"]` in `frontend/src/index.css`, then reference it via `var(--your-token)` in components or charts.
  - **Testing**: Run `node --test frontend/tests/theme-toggle.test.mjs` and `cd frontend && npm run build`.

---

## 📁 Project Structure

```text
├── backend/
│   ├── routes/
│   │   ├── weather.js          # /api/search-city, /api/reverse-geocode, /api/weather, /api/air-quality, /api/air, /api/history, /api/india-alerts, /api/cache-status
│   │   └── ai.js               # /api/ask, /api/transcribe, /api/chat-history, /api/ai/status
│   ├── utils/
│   │   ├── alerts.js           # 10-rule agro & meteorological hazard engine
│   │   ├── cache.js            # Offline cache manager (backend/offlineCache.json)
│   │   ├── ollama.js           # Local Ollama client (http://localhost:11434/api/chat)
│   │   ├── onlineLlm.js        # Online Cloud LLM client (Groq + auto-discovery)
│   │   ├── supabase.js         # Supabase PostgreSQL logging (service-role)
│   │   └── validators.js       # Zod request validation schemas
│   ├── offlineCache.sample.json # Sample offline cache structure (runtime offlineCache.json is gitignored)
│   ├── server.js               # Express entrypoint (helmet, CORS allow-list, rate limits)
│   └── package.json
├── frontend/
│   ├── public/
│   │   ├── manifest.webmanifest
│   │   ├── sw.js               # Offline shell service worker
│   │   └── weather-icon.svg
│   ├── src/
│   │   ├── components/         # CitySearch, WeatherCard, WeatherMap, AlertCard, IndiaAlertMap, ThemeProvider, ThemeToggle, Charts, UI Primitives
│   │   ├── context/            # WeatherContext.jsx (City, Forecast, AQI, Language, Offline state)
│   │   ├── hooks/              # useWeatherMapData.js
│   │   ├── i18n/               # translations.js (11 Indian languages)
│   │   ├── pages/              # Dashboard, Forecast, HistoryPage, AirQualityPage, Assistant, OfflineStatusPage, AlertsPage
│   │   ├── App.jsx             # Lazy-loaded routes & Navbar
│   │   └── index.css           # Dark/Light CSS variables & Liquefy UI styles
│   └── vite.config.js          # Proxy + manualChunks splitting
└── supabase/
    └── schema.sql              # user_queries & cached_forecasts tables with RLS
```

> **Security Note:** If an earlier OpenWeatherMap key (`VITE_OWM_KEY`) was ever committed to git history, revoke and regenerate it in the OpenWeatherMap dashboard. Never commit `.env` or `.env.local` files.

---

## 🚀 Quick Start

### 1. Local Offline LLM (Ollama)
```powershell
ollama pull llama3.2:1b
ollama serve
```
*(If running on a laptop with an older 2 GB GPU, set `OLLAMA_LLM_LIBRARY=cpu` for stable CPU inference.)*

### 2. Backend Server
```powershell
cd weathergpt/backend
npm install
node server.js
```
Backend runs at **http://localhost:3000**.

### 3. Frontend App
```powershell
cd weathergpt/frontend
npm install
npm run dev
```
Frontend runs at **http://localhost:5173**.

---

## 🎨 Theme System (Dark / Light Bulb Toggle)

* All colors are defined as CSS variables in `frontend/src/index.css` under `:root, [data-theme="dark"]` and `[data-theme="light"]` (`--bg`, `--card`, `--metric-bg`, `--text`, `--muted`, `--accent`, `--border`, `--heading-grad`, `--good`, `--moderate`, `--unhealthy`, `--severe`).
* An inline script in `frontend/index.html` applies `document.documentElement.dataset.theme` before React mounts to prevent theme flash.
* To add a new theme token, define it in both `[data-theme="dark"]` and `[data-theme="light"]` in `index.css` and reference `var(--your-token)`.

## 🚜 Agro Advisory Rules

* Thresholds for 48h Spray Window (`SPRAY_MAX_WIND_KMH`, `SPRAY_MAX_RAIN_PROB`, `SPRAY_MAX_TEMP_C`), Irrigation (`IRRIGATION_RAIN_SKIP_MM`, `IRRIGATION_HIGH_ET0_MM`), and Harvest (`HARVEST_DRY_RAIN_MAX_MM`) live in `frontend/src/utils/agroRules.js` (`AGRO_THRESHOLDS`).
* Tune any threshold in `AGRO_THRESHOLDS` without modifying UI components.

