# WeatherGPT — Offline-First AI Weather, Disaster & Agro Advisory System

WeatherGPT is a software-only, offline-first weather intelligence, disaster screening, and agricultural advisory platform built with **React 18 + Vite**, **Node.js + Express**, **Open-Meteo**, **USGS & GDACS**, **Groq Cloud LLM** with **automatic local Ollama (`llama3.2:1b`) fallback**, and optional **Supabase PostgreSQL** logging.

---

## Features

- **Online-First with Offline Fallback**: Queries live Open-Meteo APIs when connected and automatically falls back to an atomic, multi-city JSON cache (`backend/offlineCache.json`, max 20 cities, 24h TTL) plus a `vite-plugin-pwa` Workbox service worker (`StaleWhileRevalidate` for `/api/weather`, `/api/air-quality`, `/api/disasters`, `/api/india-alerts`).
- **Hybrid AI Assistant (`POST /api/ask`)**: Prioritizes Groq Cloud LLM (`GROQ_MODEL` with automatic model discovery) and seamlessly falls back to local Ollama (`llama3.2:1b`) offline. Supports optional Server-Sent Events (`stream: true`), crop-aware prompts, and whole-word geocoding verification for cities mentioned in questions.
- **Earthquake, Tsunami & Disaster Screening (`GET /api/disasters`, `/alerts?tab=disasters`)**: Aggregates USGS M4.5+ earthquakes and GDACS cyclone/flood/volcano/drought/wildfire events across India and the northern Indian Ocean, with automated **Tsunami Watch (screening)** rules and in-session browser notifications.
- **Pan-India 18-Hub Weather Alerts (`GET /api/india-alerts`, `/alerts`)**: Evaluates 10 deterministic weather/AQI hazard rules (`backend/utils/alerts.js`) with Grid and `d3-geo` SVG Map views, 48h sparklines, and URL-synced filters.
- **Live Weather & Air-Quality Map (`WeatherMap`)**: React-Leaflet + OpenStreetMap base map with Open-Meteo live telemetry, NO2-coded AQI circles, and optional OpenWeatherMap tile layers (`VITE_OWM_KEY`).
- **6-Month Climate History & 24h Spray Planner (`/history`)**: 180-day Open-Meteo Archive trends and deterministic `SAFE` / `CAUTION` / `AVOID` spray windows.
- **Mandi Bhav Reference Advisory (`/mandi`, `GET /api/mandi`)**: Sample reference price ranges for Wheat, Paddy, Mustard, Tomato, Onion, and Potato paired with 72h harvest & transit weather guidance.
- **11 Indian Languages & Dual Voice Input**: English, Hindi, Tamil, Odia, Bengali, Marathi, Telugu, Gujarati, Punjabi, Kannada, and Malayalam with Web Speech API + Groq Whisper (`POST /api/transcribe`) and TTS playback.
- **Theme System**: `next-themes` Dark/Light mode with an animated `motion/react` Sun/Moon pill switch (`"D"` shortcut).

---

## Architecture

```mermaid
flowchart TD
    Browser["React 18 + Vite PWA (:5173)"] -->|"/api proxy + Workbox SWR"| Express["Express Backend (:3000)"]
    Browser -->|"Map Telemetry"| OpenMeteoDirect["Open-Meteo APIs"]
    Browser -->|"Map Tiles"| Tiles["OpenStreetMap & Optional OWM"]

    Express --> WeatherRoutes["routes/weather.js"]
    Express --> DisasterRoutes["routes/disasters.js"]
    Express --> AIRoutes["routes/ai.js"]

    WeatherRoutes --> OpenMeteo["Open-Meteo Forecast / AQ / Geo / Archive"]
    WeatherRoutes --> OWM["OpenWeatherMap Air Pollution (/api/air)"]
    DisasterRoutes --> Feeds["USGS Earthquakes & GDACS Events"]
    AIRoutes --> Groq["Groq Cloud (LLM + Whisper)"]
    AIRoutes --> Ollama["Local Ollama (llama3.2:1b :11434)"]

    Express <--> Cache["utils/cache.js (Atomic Multi-City JSON)"]
    Express <--> Supabase["Supabase PostgreSQL (RLS + X-Session-Id)"]
```

---

## Setup & Run Guide

### 1. Local Offline LLM (Ollama)
```bash
ollama pull llama3.2:1b
ollama serve
```
*On laptops with limited GPU VRAM on Windows:*
```powershell
$env:OLLAMA_LLM_LIBRARY="cpu"; $env:CUDA_VISIBLE_DEVICES="-1"; ollama serve
```

### 2. Environment Files

**Backend (`backend/.env`):** copy `backend/.env.example`:
- Windows: `copy backend\.env.example backend\.env`
- Linux/macOS: `cp backend/.env.example backend/.env`

**Frontend (`frontend/.env.local`):** copy `frontend/.env.example`:
- Windows: `copy frontend\.env.example frontend\.env.local`
- Linux/macOS: `cp frontend/.env.example frontend/.env.local`

### 3. Install & Run

**Windows / Linux / macOS (from repo root):**
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`
- Optional Supabase schema: run `supabase/schema.sql` in the Supabase SQL Editor (includes `user_queries.session_id` and `cached_forecasts`).

---

## Environment Variables (Placeholders Only)

| Variable | File | Default / Placeholder | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | `backend/.env` | `3000` | Express server port |
| `NODE_ENV` | `backend/.env` | `development` | Environment (`production` hides internal error messages) |
| `CORS_ORIGINS` | `backend/.env` | `http://localhost:5173` | Comma-separated CORS allow-list |
| `OLLAMA_URL` | `backend/.env` | `http://localhost:11434/api/chat` | Local Ollama chat endpoint |
| `OLLAMA_TAGS_URL` | `backend/.env` | `http://localhost:11434/api/tags` | Local Ollama tags endpoint |
| `OFFLINE_MODEL` | `backend/.env` | `llama3.2:1b` | Local Ollama model name |
| `GROQ_API_KEY` | `backend/.env` | `your_groq_api_key_here` | Optional Groq Cloud LLM & Whisper key |
| `GROQ_MODEL` | `backend/.env` | `qwen/qwen3.8-27b` | Preferred Groq model (auto-discovers on 404) |
| `ALLOW_INSECURE_TLS` | `backend/.env` | `# ALLOW_INSECURE_TLS=false` | **Dev only, never in production** |
| `SUPABASE_URL` | `backend/.env` | `https://your-project.supabase.co` | Optional Supabase URL |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env` | `your-supabase-service-role-secret-key` | Optional server-side Supabase key |
| `OWM_KEY` | `backend/.env` | `your_openweathermap_key_here` | Optional OpenWeatherMap key for `/api/air` |
| `VITE_OWM_KEY` | `frontend/.env.local` | `your_openweathermap_key_here` | Optional OpenWeatherMap key for map overlays |

---

## API Reference

| Method & Path | Query / Body | Description |
| :--- | :--- | :--- |
| `GET /` | — | Root status and endpoint list |
| `GET /api/health` | — | Uptime, version, Ollama/Groq/Supabase status, cache age |
| `GET /api/search-city` | `city` | Geocodes city; falls back offline to cache + 18 Indian hubs |
| `GET /api/reverse-geocode` | `lat`, `lon` | Resolves GPS coordinates with offline hub fallback |
| `GET /api/weather` | `lat`, `lon`, `days` (1–16), `cityName` | Forecast + 10-rule alerts with offline fallback |
| `GET /api/air-quality` | `lat`, `lon`, `cityName` | Open-Meteo AQI & pollutants with offline fallback |
| `GET /api/air` | `lat`, `lon` | Optional OpenWeatherMap `air_pollution` proxy |
| `GET /api/history` | `lat`, `lon`, `cityName` | 180-day climate archive + monthly summary |
| `GET /api/india-alerts` | — | Batched 18-hub Pan-India alert scan + 48h sparklines |
| `GET /api/disasters` | `lat` (opt), `lon` (opt), `refresh` | USGS + GDACS regional hazards & tsunami screening |
| `GET /api/mandi` | — | Sample reference crop prices + 72h harvest advisory |
| `GET /api/cache-status` | — | Local cache flags + Ollama reachability |
| `POST /api/ask` | `question`, `language`, `crop`, `stream`, `city`, `forecast` | Hybrid Groq -> Ollama AI advisory (JSON or SSE) |
| `POST /api/transcribe` | `audioBase64` (<=~5MB), `mimeType`, `language` | Groq Whisper audio transcription |
| `GET /api/chat-history` | `limit` (1–50), header `X-Session-Id` | Per-session Supabase chat history (empty without header) |
| `GET /api/ai/status` | — | Ollama status + Groq configured flag |

---

## Testing & CI

```bash
# Run all backend + frontend unit & component tests
npm test

# Production build (includes Workbox PWA generation)
npm run build
```
GitHub Actions CI (`.github/workflows/ci.yml`) runs on every push and pull request to `main` on Node 20.

---

## Security Notes

- **Key Rotation Warning:** If an earlier OpenWeatherMap key (`VITE_OWM_KEY`) was ever committed to git history, revoke and regenerate it in the OpenWeatherMap dashboard immediately.
- **Hardening:** Express uses `helmet`, a `CORS_ORIGINS` allow-list, `express-rate-limit` (120 req/min/IP globally; 20 req/min/IP on `/api/ask` and `/api/transcribe`), `zod` input validation, `1 MB` global JSON limit (`8 MB` scoped to `/api/transcribe`), and production error masking.
- **`ALLOW_INSECURE_TLS`:** Intended strictly for local development behind SSL-inspecting proxies and ignored when `NODE_ENV=production`.

---

## Screenshots

- `[INSERT SCREENSHOT: Dashboard page – dark theme]`
- `[INSERT SCREENSHOT: Dashboard page – light theme]`
- `[INSERT SCREENSHOT: Air Quality page with live WeatherMap]`
- `[INSERT SCREENSHOT: Alerts page – Earthquake & Disasters tab]`
- `[INSERT SCREENSHOT: 6-Month History & 24-Hour Spray Planner]`
- `[INSERT SCREENSHOT: AI Assistant page]`

---

## Data Sources, Attribution & Disclaimers

- **Data Sources:** Open-Meteo (Forecast, Air Quality, Geocoding, Archive), USGS Earthquake Hazards Program, GDACS (Global Disaster Alert and Coordination System), OpenStreetMap contributors, OpenWeatherMap, Groq, Ollama, and Supabase.
- **Limitations & Disclaimers:**
  - All weather, AQI, earthquake, and GDACS alerts are **automated and unofficial**. Always verify official warnings with **IMD** (`mausam.imd.gov.in`), **INCOIS** (`incois.gov.in`), and **NDMA** (`ndma.gov.in`). Call **112** in an emergency.
  - **Tsunami Watch (screening)** entries are automated geophysical screenings, **not** confirmed tsunami warnings.
  - **Mandi Bhav (`/mandi`)** displays **sample reference price ranges** for demonstration, not live market feeds.
