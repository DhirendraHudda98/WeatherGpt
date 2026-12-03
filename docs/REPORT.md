# WEATHERGPT — OFFLINE-FIRST AI WEATHER & AGRO ADVISORY SYSTEM

**A Capstone Project Report**

Submitted in partial fulfillment of the requirements for the award of the degree of

**Bachelor of Technology in Computer Science and Engineering**

by

**[INSERT STUDENT NAME]**
Registration No.: **[INSERT REGISTRATION NUMBER]**

Under the Guidance of

**[INSERT GUIDE NAME]**
[INSERT GUIDE DESIGNATION], Department of Computer Science and Engineering

**[INSERT DEPARTMENT NAME]**
**[INSERT UNIVERSITY / COLLEGE NAME]**
**[INSERT CITY, STATE]**
**[INSERT SUBMISSION MONTH, YEAR]**

---

## CERTIFICATE

This is to certify that the capstone project report entitled **"WeatherGPT – Offline-First AI Weather & Agro Advisory System"** is a bona fide record of the project work carried out by **[INSERT STUDENT NAME]** (Registration No.: **[INSERT REGISTRATION NUMBER]**) in partial fulfillment of the requirements for the award of the degree of **Bachelor of Technology in Computer Science and Engineering** at **[INSERT UNIVERSITY / COLLEGE NAME]** during the academic year **[INSERT ACADEMIC YEAR]**.

| | |
| :--- | :--- |
| **[INSERT GUIDE NAME]** | **[INSERT HOD NAME]** |
| Project Guide | Head of Department |
| Department of Computer Science and Engineering | Department of Computer Science and Engineering |
| Date: [INSERT DATE] | Date: [INSERT DATE] |

**[INSERT EXTERNAL EXAMINER SIGNATURE PLACEHOLDER]**

---

## DECLARATION

I hereby declare that the project work entitled **"WeatherGPT – Offline-First AI Weather & Agro Advisory System"** submitted to **[INSERT UNIVERSITY / COLLEGE NAME]** is an original work carried out by me under the supervision of **[INSERT GUIDE NAME]**. The matter embodied in this report has not been submitted earlier for the award of any other degree or diploma to this or any other university or institution.

Place: [INSERT CITY]  
Date: [INSERT DATE]

**[INSERT STUDENT NAME]**  
Registration No.: [INSERT REGISTRATION NUMBER]

---

## ACKNOWLEDGEMENT

I express my sincere gratitude to **[INSERT GUIDE NAME]**, Department of Computer Science and Engineering, for continuous technical guidance, constructive feedback, and encouragement throughout the design and implementation of WeatherGPT.

I am thankful to **[INSERT HOD NAME]**, Head of the Department of Computer Science and Engineering, and the faculty members of **[INSERT UNIVERSITY / COLLEGE NAME]** for providing the academic environment and computing resources necessary for this capstone project.

I also acknowledge the open-source communities and public data providers whose tools and APIs made this work possible, including Open-Meteo, Ollama, Groq, OpenStreetMap, Leaflet, React, Express, and Supabase. Finally, I thank my family and peers for their constant support.

---

## EXECUTIVE SUMMARY

Agricultural decision-making in developing and rural regions depends heavily on timely, localized, and actionable weather intelligence. However, conventional weather applications present raw meteorological numbers without agronomic context, rely exclusively on uninterrupted cloud connectivity, and are predominantly available in English. **WeatherGPT** addresses these barriers through an offline-first, hybrid-inference web platform built with a React 18 and Vite frontend, a Node.js and Express backend, deterministic meteorological and agronomic rule engines, and a dual-tier Large Language Model (LLM) pipeline.

When internet connectivity is available, WeatherGPT retrieves live forecasts, air-quality indices, 180-day historical archives, and Pan-India 18-hub hazard scans from Open-Meteo APIs, while routing natural-language queries to Groq Cloud LLM and optional Whisper voice transcription. Every successful fetch is persisted to a local JSON cache (`backend/offlineCache.json`) and optionally logged to a Supabase PostgreSQL database protected by Row Level Security (RLS). When connectivity drops or cloud APIs time out, the system automatically falls back to the cached telemetry and runs local inference via Ollama (`llama3.2:1b`), while a Progressive Web App (PWA) service worker serves the application shell. Deterministic rule engines (`backend/utils/alerts.js` and `frontend/src/utils/agroRules.js`) compute hazard severities, 48-hour spraying windows, irrigation guidance, and pest risk scores independently of the LLM, ensuring safety-critical thresholds are never hallucinated.

---

## ABSTRACT

WeatherGPT is an offline-first, AI-assisted weather intelligence and agricultural advisory web application designed to translate meteorological telemetry into practical field guidance across eleven Indian languages. Unlike hardware-dependent weather stations or cloud-only consumer forecast applications, WeatherGPT operates purely on software using public Open-Meteo forecast, air-quality, geocoding, and historical archive APIs, supplemented by interactive OpenStreetMap and optional OpenWeatherMap tile layers.

The architecture follows a strict online-first with automatic offline-fallback strategy. A React 18 single-page application (SPA) built with Vite, Tailwind CSS, Recharts, and React-Leaflet communicates with a Node.js Express backend. During online operation, the backend fetches live 16-day forecasts, air quality, 6-month climate archives, and batched alerts across 18 Indian agro-climatic hubs, persists snapshots to `backend/offlineCache.json`, and optionally logs queries and forecast metadata to Supabase PostgreSQL. Natural-language advisory requests to `POST /api/ask` support on-the-fly city detection, ground prompts in real telemetry, and prioritize Groq cloud inference with automatic fallback to a local Ollama `llama3.2:1b` instance. Voice queries are supported via browser Web Speech API and server-side Groq Whisper (`whisper-large-v3-turbo`).

To ensure reliable agricultural guidance, deterministic engines evaluate 10 hazard rules and crop-specific spraying, irrigation, and pest thresholds without relying on generative AI for severity classification. The interface supports 11 Indian languages, dark and light themes via `next-themes`, and PWA shell caching. Automated unit tests verify core date/time, threshold, and theme-toggle behaviors, while planned enhancements address multi-city caching, rate limiting, and unimplemented market-price modules.

---

## TABLE OF CONTENTS

- [CERTIFICATE](#certificate)
- [DECLARATION](#declaration)
- [ACKNOWLEDGEMENT](#acknowledgement)
- [EXECUTIVE SUMMARY](#executive-summary)
- [ABSTRACT](#abstract)
- [LIST OF FIGURES](#list-of-figures)
- [LIST OF TABLES](#list-of-tables)
- [LIST OF ABBREVIATIONS](#list-of-abbreviations)
- [CHAPTER 1 – INTRODUCTION](#chapter-1--introduction)
- [CHAPTER 2 – LITERATURE REVIEW & EXISTING SYSTEMS](#chapter-2--literature-review--existing-systems)
- [CHAPTER 3 – SYSTEM REQUIREMENTS](#chapter-3--system-requirements)
- [CHAPTER 4 – SYSTEM DESIGN & ARCHITECTURE](#chapter-4--system-design--architecture)
- [CHAPTER 5 – IMPLEMENTATION](#chapter-5--implementation)
- [CHAPTER 6 – TESTING & VALIDATION](#chapter-6--testing--validation)
- [CHAPTER 7 – RESULTS & DISCUSSION](#chapter-7--results--discussion)
- [CHAPTER 8 – SECURITY, PRIVACY & ETHICAL CONSIDERATIONS](#chapter-8--security-privacy--ethical-considerations)
- [CHAPTER 9 – LIMITATIONS & FUTURE SCOPE](#chapter-9--limitations--future-scope)
- [CHAPTER 10 – CONCLUSION](#chapter-10--conclusion)
- [REFERENCES](#references)
- [APPENDICES](#appendices)

---

## LIST OF FIGURES

- **Figure 4.1:** Overall System Architecture of WeatherGPT
- **Figure 4.2:** Deployment Architecture Diagram
- **Figure 4.3:** Sequence Diagram of `POST /api/ask` with Online-to-Offline Fallback
- **Figure 4.4:** Entity-Relationship (ER) Diagram of Supabase PostgreSQL Schema
- **Figure 4.5:** System Use-Case Diagram
- **Figure 4.6:** Level-0 Context Data Flow Diagram (DFD)
- **Figure 4.7:** Level-1 Data Flow Diagram (DFD)
- **Figure 4.8:** Frontend Component Hierarchy Tree
- **Figure 7.1:** Dashboard Page (Dark and Light Themes) [Placeholder]
- **Figure 7.2:** Multi-Day Forecast Explorer Page [Placeholder]
- **Figure 7.3:** Air Quality & Live Interactive Weather Map Page [Placeholder]
- **Figure 7.4:** Whole-India 18-Hub Alerts Monitor (Grid & SVG Map) [Placeholder]
- **Figure 7.5:** 6-Month Climate History & 24-Hour Spray Planner [Placeholder]
- **Figure 7.6:** AI Assistant Multilingual Voice & Chat Interface [Placeholder]
- **Figure 7.7:** Offline Status & Ollama Diagnostics Page [Placeholder]

---

## LIST OF TABLES

- **Table 2.1:** Comparison of WeatherGPT with Existing Weather and Agro-Advisory Systems
- **Table 3.1:** Primary System Use Cases
- **Table 4.1:** `user_queries` Table Schema (`supabase/schema.sql`)
- **Table 4.2:** `cached_forecasts` Table Schema (`supabase/schema.sql`)
- **Table 4.3:** Backend REST API Endpoints Summary
- **Table 4.4:** Frontend Routes and Page Mapping
- **Table 5.1:** Deterministic Alert Engine Rules (`backend/utils/alerts.js`)
- **Table 5.2:** Deterministic Agro Advisory Thresholds (`frontend/src/utils/agroRules.js`)
- **Table 5.3:** Supported Crops and Conditional Guidance Rules
- **Table 5.4:** 24-Hour Crop Spray Planner Slot Classification (`HistoryPage.jsx`)
- **Table 5.5:** Supported Languages and Speech Locales (`translations.js`)
- **Table 6.1:** Implemented Unit Tests (`frontend/tests/`)
- **Table 6.2:** Comprehensive System Test Plan and Test Cases
- **Table 9.1:** Prioritized Limitations and Future Enhancement Roadmap
- **Table B.1:** Environment Variables Reference (Names Only)

---

## LIST OF ABBREVIATIONS

| Abbreviation | Full Form |
| :--- | :--- |
| API | Application Programming Interface |
| AQI | Air Quality Index |
| CO | Carbon Monoxide |
| CORS | Cross-Origin Resource Sharing |
| CPU | Central Processing Unit |
| CSS | Cascading Style Sheets |
| DFD | Data Flow Diagram |
| ER | Entity-Relationship |
| ET0 | Reference Evapotranspiration (FAO Penman-Monteith) |
| GPS | Global Positioning System |
| HTTP / HTTPS | Hypertext Transfer Protocol / Secure |
| i18n | Internationalization |
| IMD | India Meteorological Department |
| JSON | JavaScript Object Notation |
| LLM | Large Language Model |
| NO2 | Nitrogen Dioxide |
| O3 | Ozone |
| OSM | OpenStreetMap |
| OWM | OpenWeatherMap |
| PM2.5 / PM10 | Particulate Matter <= 2.5 µm / <= 10 µm |
| PWA | Progressive Web App |
| REST | Representational State Transfer |
| RLS | Row Level Security |
| SO2 | Sulphur Dioxide |
| SPA | Single-Page Application |
| STT / TTS | Speech-to-Text / Text-to-Speech |
| SW | Service Worker |
| TLS | Transport Layer Security |
| UI / UX | User Interface / User Experience |
| UV | Ultraviolet |
| WCAG | Web Content Accessibility Guidelines |
| WMO | World Meteorological Organization |

---

# CHAPTER 1 – INTRODUCTION

## 1.1 Background

Agriculture remains a primary livelihood across India and other agrarian economies, where daily field operations such as pesticide spraying, fertilizer application, irrigation scheduling, and harvesting are acutely sensitive to short-term meteorological fluctuations. Sudden convective thunderstorms, heat waves, frost events, high wind speeds, and unseasonal rainfall can cause severe crop loss, chemical wash-off, or health hazards for farm workers.

Over the past decade, global numerical weather prediction datasets and public meteorological APIs such as Open-Meteo have made high-resolution hourly forecasts, soil moisture estimates, evapotranspiration (`et0_fao_evapotranspiration`), and air-quality metrics freely accessible over HTTP. Simultaneously, advances in lightweight quantized Large Language Models (such as Meta's Llama 3.2 1B served locally via Ollama) and fast cloud inference APIs (such as Groq) have enabled natural-language conversational interfaces capable of explaining complex weather phenomena in plain, localized language.

## 1.2 Problem Statement

Despite the availability of raw weather data, rural and semi-urban users—especially farmers—face three persistent barriers when attempting to act on meteorological information:

1. **Raw Data Without Actionable Context:** Standard consumer weather apps display temperature, humidity, or wind speed in isolation without translating them into domain-specific operational thresholds (for example, whether wind speed exceeds safe foliar spray drift limits or whether upcoming 3-day rainfall makes irrigation wasteful).
2. **Intermittent or Absent Connectivity:** Rural agricultural zones frequently experience unstable cellular data coverage. Purely cloud-dependent web applications and AI assistants fail completely when network requests time out, leaving users without access to previously fetched forecasts or advisory support.
3. **Language and Literacy Barriers:** Most technical weather dashboards and AI tools operate primarily in English, limiting usability for farmers who communicate in regional Indian languages or who prefer voice interaction over typing.

## 1.3 Motivation

The motivation for **WeatherGPT** stems from the need to bridge raw meteorological telemetry and practical agricultural decision-making in an affordable, software-only, offline-resilient package. Hardware-based IoT weather stations (such as ESP32 sensor nodes) require physical procurement, calibration, power management, and maintenance, which restricts scalability. By eliminating custom hardware dependencies and relying instead on open meteorological APIs, deterministic safety rules, local JSON caching, Progressive Web App (PWA) shell caching, and an automatic cloud-to-local LLM fallback pipeline, WeatherGPT aims to remain functional even under degraded network conditions while supporting 11 Indian languages.

## 1.4 Objectives

The primary objectives of the WeatherGPT capstone project are:

1. **Develop an Offline-First Full-Stack Architecture:** Implement a React + Vite frontend and Node.js + Express backend that prioritizes live Open-Meteo APIs when online and automatically falls back to a persistent local cache (`backend/offlineCache.json`) and PWA service worker (`public/sw.js`) when offline.
2. **Build a Hybrid Cloud-to-Local AI Advisory Pipeline:** Route natural-language user queries (`POST /api/ask`) to Groq Cloud LLM first, with automatic fallback to a local Ollama (`llama3.2:1b`) instance, grounded strictly in live or cached weather, air-quality, alert, and 6-month historical data.
3. **Ensure Safety via Deterministic Rule Engines:** Separate hazard classification and agro-advisory calculations (`backend/utils/alerts.js` and `frontend/src/utils/agroRules.js`) from generative LLM output so that severity levels, 48-hour spray windows, irrigation hints, and pest risks are computed deterministically.
4. **Provide Pan-India Alert Monitoring and Historical Analytics:** Implement a batched 18-hub Pan-India alert scanner (`GET /api/india-alerts`) with both card grid and `d3-geo` SVG map views, alongside a 180-day historical climate archive (`GET /api/history`) and 24-hour spray planner.
5. **Integrate Live Interactive Weather & Air-Quality Mapping:** Build a `react-leaflet` map (`WeatherMap.jsx`) combining OpenStreetMap base tiles, Open-Meteo live weather and NO2/AQI overlays, and optional OpenWeatherMap tile layers.
6. **Support Multilingual Accessibility and Dual Voice Input:** Provide UI localization and AI advisory output across 11 Indian languages, dark/light theme support (`next-themes`), and dual voice input (browser Web Speech API and server-side Groq Whisper transcription).

## 1.5 Scope

The implemented scope of WeatherGPT covers:
- A 7-route React 18 SPA (`Dashboard`, `Forecast`, `HistoryPage`, `AirQualityPage`, `Assistant`, `OfflineStatusPage`, and `AlertsPage`).
- A Node.js Express backend exposing 10 REST endpoints across weather, air quality, geocoding, reverse geocoding, 6-month history, 18-hub India alerts, cache diagnostics, AI chat, chat history, and audio transcription.
- Optional Supabase PostgreSQL persistence for user query logs (`user_queries`) and forecast cache metadata (`cached_forecasts`).
- Client-side unit tests (`frontend/tests/dashboard.test.mjs` and `frontend/tests/theme-toggle.test.mjs`) and production Vite bundling.

## 1.6 Limitations

As a capstone prototype, the current implementation has defined boundaries:
- The offline JSON cache (`backend/offlineCache.json`) stores only the single most recently fetched city forecast, air-quality snapshot, 6-month history, and Pan-India alert scan, rather than a multi-city cache.
- Weather alerts are derived from Open-Meteo model forecasts using deterministic thresholds and are not official India Meteorological Department (IMD) warnings.
- Features mentioned in early documentation—specifically a Mandi Bhav crop-price page (`/mandi`) and `/api/mandi` endpoint—are not yet implemented in the codebase.

---

# CHAPTER 2 – LITERATURE REVIEW & EXISTING SYSTEMS

## 2.1 Overview of Weather and Agro-Advisory Platforms

Digital weather dissemination for agriculture generally falls into three categories: official meteorological portals, global consumer weather applications, and specialized agricultural extension apps.

### 2.1.1 Official Meteorological Portals (IMD / Mausam)
The India Meteorological Department (IMD) provides official district-level warnings, radar imagery, and Agromet advisories [CITATION NEEDED]. While authoritative for official severe-weather warnings, official portals are often dense, desktop-oriented, and lack conversational Q&A or personalized spray-window calculations tailored to a user's exact coordinates and crop selection.

### 2.1.2 Open-Meteo and Consumer Weather Apps
Open-Meteo offers free, open-source numerical weather prediction APIs aggregating global and regional models (ECMWF, GFS, ICON) without requiring API keys for non-commercial use. Most consumer weather applications built on top of public APIs display hourly temperature, precipitation, and wind metrics, but fail to compute agro-meteorological indicators such as FAO-56 reference evapotranspiration (`et0_fao_evapotranspiration`), 0–7 cm soil moisture, foliar spray drift windows, or fungal blight risk. Furthermore, standard web apps cease functioning when offline.

### 2.1.3 Agricultural Advisory Applications (Kisan-Type Apps)
Government and private agritech portals (such as Kisan Suvidha or Meghdoot [CITATION NEEDED]) deliver periodic crop advisories and market information. However, many rely on static bulletin updates rather than real-time hourly telemetry, lack an offline-capable local LLM assistant for follow-up questions, and do not combine live Leaflet weather-layer mapping with 6-month historical trend visualization in a single lightweight PWA.

## 2.2 Comparative Analysis

Table 2.1 compares WeatherGPT against representative existing systems across key technical and usability dimensions.

**Table 2.1:** Comparison of WeatherGPT with Existing Weather and Agro-Advisory Systems

| Feature / Capability | Official Portals (e.g., IMD) | Standard Consumer Weather Apps | Traditional Agro-Advisory Apps | WeatherGPT (Proposed System) |
| :--- | :--- | :--- | :--- | :--- |
| **Forecast & Soil Telemetry** | Official bulletins; limited hourly soil APIs | Basic temp, rain, wind | Periodic static advisories | Live Open-Meteo hourly/daily + soil temp/moisture + ET0 |
| **Offline Resilience** | Requires active connection | Fails or shows empty state offline | Partial SMS/cached bulletins | Backend JSON cache + PWA shell SW + local Ollama LLM |
| **AI Conversational Assistant** | None | Rare; cloud-only | Rare; scripted FAQ | Hybrid Groq Cloud -> automatic local `llama3.2:1b` fallback |
| **Deterministic Hazard Rules** | Official IMD color warnings | Basic severe alerts | Manual agronomist bulletins | 10-rule alert engine + deterministic spray/irrigation/pest rules |
| **Multilingual Voice & Text** | Limited regional PDFs | Primarily English | Regional text/IVR | 11 Indian languages + Web Speech & Groq Whisper + TTS |
| **Interactive Live Map** | Static radar/satellite images | Basic map view | Typically absent | React-Leaflet + OSM + NO2 AQI circle + optional OWM overlays |
| **Hardware Requirement** | None (client) | None (client) | None (client) | Software-only (zero ESP32/sensor hardware needed) |

## 2.3 Research Gap

The review of existing systems reveals a clear gap: **no lightweight, software-only web platform combines deterministic agro-meteorological rule engines, live multi-layer mapping, 11-language voice interaction, and a true offline-fallback AI pipeline (cloud LLM degrading gracefully to a local quantized LLM) in a single offline-first PWA.** WeatherGPT is designed specifically to fill this gap.

---

# CHAPTER 3 – SYSTEM REQUIREMENTS

## 3.1 Functional Requirements

1. **FR-1 City Search & Geolocation:** Users shall search cities via debounced geocoding (`GET /api/search-city`), use browser GPS with reverse geocoding (`GET /api/reverse-geocode`), and save favorite/recent cities in `localStorage`.
2. **FR-2 Live & Cached Weather Forecast:** The system shall fetch 3-, 7-, or 16-day forecasts (`GET /api/weather`) including current conditions, hourly series, daily outlook, sunrise/sunset, soil temperature/moisture, and ET0, falling back to `backend/offlineCache.json` on failure.
3. **FR-3 Air Quality & Live Map Visualization:** The system shall fetch pollutant concentrations (`PM2.5`, `PM10`, `O3`, `NO2`, `SO2`, `CO`, US/European AQI) via `GET /api/air-quality` and render an interactive `react-leaflet` map (`WeatherMap.jsx`) with OpenStreetMap tiles, NO2-colored circles, and optional OpenWeatherMap overlays.
4. **FR-4 Deterministic Weather Alerts & Pan-India Monitor:** The backend shall evaluate 10 hazard rules (`alerts.js`) for both single-city forecasts and an 18-hub Pan-India batch scan (`GET /api/india-alerts`), supporting filtering, 48-hour sparklines, `d3-geo` SVG map inspection, and browser notifications.
5. **FR-5 Agro-Advisory & Pest Bioshield:** The frontend shall compute deterministic 48-hour spray windows, irrigation hints, harvest readiness, crop-specific notes across 6 crops (`agroRules.js`), and fungal/pest risk scores (`AgroPestWidget.jsx`).
6. **FR-6 Hybrid AI Assistant & Voice Pipeline:** Users shall ask weather and farming questions (`POST /api/ask`) in 11 languages, using Web Speech API or `MediaRecorder` + Groq Whisper (`POST /api/transcribe`) for voice input and `speechSynthesis` for audio playback.
7. **FR-7 6-Month Climate History & Spray Planner:** The system shall aggregate 180 days of Open-Meteo archive data (`GET /api/history`) into monthly charts and a 24-hour spray suitability matrix.
8. **FR-8 Offline Diagnostics & Theme Switching:** Users shall inspect cache and Ollama status (`/offline-status`), ping the local LLM, and switch between dark and light themes (`ThemeToggle.jsx`, `"D"` shortcut).

## 3.2 Non-Functional Requirements

- **Offline Support:** Core shell assets must be cached by `public/sw.js` (`weathergpt-shell-v1`), while `/api/*` responses must degrade gracefully to `backend/offlineCache.json` and local Ollama (`localhost:11434`).
- **Performance:** Route-level code splitting via `React.lazy` and Vite `manualChunks` (`react-vendor`, `charts-vendor`); debounced search (320 ms); 10-minute auto-refresh interval on `WeatherMap` with `AbortController` cancellation.
- **Security:** API keys (`GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWM_KEY`, `VITE_OWM_KEY`) must reside strictly in `.env` / `.env.local` excluded by `.gitignore`. Supabase RLS must prevent unmediated client writes.
- **Accessibility:** Severity indicators must combine color, icon/symbol, and text labels; interactive controls must support keyboard focus, `aria-label` / `aria-checked` attributes, and `prefers-reduced-motion`.
- **Multilingual Usability:** All core navigation, labels, and AI responses must support 11 Indian languages (`en`, `hi`, `ta`, `or`, `bn`, `mr`, `te`, `gu`, `pa`, `kn`, `ml`).

## 3.3 Hardware and Software Requirements

**Development & Runtime Hardware (Minimum Recommended):**
- Processor: 64-bit dual-core or quad-core CPU (x86_64)
- RAM: 4 GB minimum (8 GB recommended when running local Ollama `llama3.2:1b`)
- Storage: 2 GB free disk space (for Node dependencies and ~1.3 GB `llama3.2:1b` model weights)
- Network: Broadband internet for initial data sync and optional cloud LLM/OWM tiles; offline capable thereafter

**Software Stack:**
- Operating System: Windows 10/11, macOS, or Linux
- Runtime: Node.js v18+ (ES Modules), npm
- Local LLM Engine: Ollama (`llama3.2:1b`) on port `11434`
- Frontend Libraries: React `18.3.1`, Vite `5.4.21`, `react-router-dom` `6.26.1`, Tailwind CSS `3.4.10`, `recharts` `3.11.1`, `leaflet`, `react-leaflet` `4.x`, `d3-geo`, `motion`, `next-themes`, `lucide-react`, `sonner`
- Backend Libraries: Express `4.19.2`, `cors` `2.8.5`, `dotenv` `16.4.5`, `@supabase/supabase-js` `2.45.0`

## 3.4 Use-Case Summary

**Table 3.1:** Primary System Use Cases

| Use-Case ID | Actor | Use Case Name | Primary Flow Summary |
| :--- | :--- | :--- | :--- |
| **UC-01** | Farmer / User | Search or Locate City | Searches city name or clicks GPS button; system resolves coordinates and updates `WeatherContext`. |
| **UC-02** | Farmer / User | View Current Weather & Agro Advisory | Views temperature, night-aware sky state, compass wind dial, spray window, irrigation hint, and pest risk. |
| **UC-03** | Farmer / User | Explore Multi-Day Forecast | Selects 3/7/16-day horizon and inspects hourly breakdown and Recharts graphs. |
| **UC-04** | Farmer / User | Monitor Air Quality & Live Map | Inspects US/EU AQI, 6 pollutants, NO2 map circle, and OWM overlays. |
| **UC-05** | Farmer / User | Ask Multilingual AI Assistant | Submits text or voice query; backend runs Groq Cloud or falls back to local Ollama `llama3.2:1b`. |
| **UC-06** | Farmer / User | Monitor Pan-India Alerts | Views 18-hub severity summary, filters by region/severity, inspects `d3-geo` map and detail modal. |
| **UC-07** | Farmer / User | Analyze 6-Month Climate History | Views 180-day rainfall/temperature charts, 24h spray matrix, and prints report. |
| **UC-08** | Farmer / User | Verify Offline Readiness | Opens `/offline-status` to inspect cached datasets and ping local Ollama. |

---

# CHAPTER 4 – SYSTEM DESIGN & ARCHITECTURE

## 4.1 Overall System Architecture

WeatherGPT employs a decoupled client-server architecture designed around an **online-first with offline-fallback** execution model. The frontend is a React 18 single-page application bundled with Vite (`port 5173`), utilizing `react-router-dom` for client-side routing, `WeatherContext` for shared meteorological and localization state, `next-themes` for dark/light theme persistence, Recharts for climate graphs, and React-Leaflet (`leaflet` + `react-leaflet` v4) plus `d3-geo` for geographic visualizations. A PWA service worker (`public/sw.js`) caches static shell assets while explicitly bypassing `/api` calls so that offline data fallback is handled deterministically by the backend.

The backend is a Node.js + Express REST server (`port 3000`) split into two routers: `routes/weather.js` and `routes/ai.js`. When online, the backend queries Open-Meteo Forecast, Air Quality, Geocoding, and Historical Archive APIs, BigDataCloud reverse geocoding, optional OpenWeatherMap Air Pollution APIs, and Groq Cloud (`qwen/qwen3.8-27b` or auto-discovered model, plus `whisper-large-v3-turbo` for audio). Every successful weather, air-quality, 6-month history, and Pan-India alert payload is persisted synchronously to `backend/offlineCache.json` via `utils/cache.js` and optionally logged to Supabase PostgreSQL via `utils/supabase.js`. Figure 4.1 illustrates the complete system architecture.

```mermaid
flowchart TD
    User["Farmer / User Browser (PWA)"] --> SW["Service Worker (public/sw.js)"]
    User --> FE["React 18 + Vite Frontend (:5173)"]
    FE -->|"/api proxy"| BE["Node.js + Express Backend (:3000)"]
    FE -->|"Direct Map Data (useWeatherMapData)"| OM_Direct["Open-Meteo Forecast & AQ APIs"]
    FE -->|"Base & Weather Tiles"| MapTiles["OpenStreetMap & Optional OWM Tiles"]

    BE --> WR["routes/weather.js"]
    BE --> AR["routes/ai.js"]

    WR --> OM_API["Open-Meteo APIs (Forecast, AQ, Geo, Archive)"]
    WR --> BDC["BigDataCloud Reverse Geocode"]
    WR --> OWM_API["OpenWeatherMap Air Pollution (/api/air)"]
    WR --> Alerts["utils/alerts.js (10-Rule Engine)"]
    WR --> Cache["utils/cache.js (offlineCache.json)"]
    WR --> Supa["utils/supabase.js (PostgreSQL + RLS)"]

    AR --> OnlineLLM["utils/onlineLlm.js (Groq Cloud + Whisper)"]
    AR --> Ollama["utils/ollama.js (Local llama3.2:1b :11434)"]
    AR --> Cache
    AR --> Supa
```
*Figure 4.1: Overall System Architecture of WeatherGPT*

## 4.2 Deployment Architecture

In local and edge deployments, the frontend dev/preview server, Express API server, and Ollama inference daemon run on the host machine (with Ollama optionally pinned to CPU via `OLLAMA_LLM_LIBRARY=cpu` on memory-constrained laptops), while external cloud APIs (Open-Meteo, Groq, Supabase, OpenStreetMap, OpenWeatherMap) are accessed over HTTPS when internet connectivity is present. Figure 4.2 depicts the deployment topology.

```mermaid
flowchart LR
    subgraph ClientDevice["Client Browser / Mobile PWA"]
        UI["React SPA + LocalStorage + SW Cache"]
    end

    subgraph LocalHost["Local / Edge Host"]
        Vite["Vite Dev / Static Server (:5173)"]
        Express["Express Backend (:3000)"]
        JSONCache["backend/offlineCache.json"]
        OllamaSrv["Ollama Daemon (:11434, llama3.2:1b)"]
    end

    subgraph CloudServices["External Cloud Services (Online Only)"]
        OpenMeteo["Open-Meteo APIs"]
        GroqCloud["Groq Cloud (LLM + Whisper)"]
        SupabaseDB["Supabase PostgreSQL"]
        TileCDNs["OSM & OWM Tile CDNs"]
    end

    UI <-->|"HTTP"| Vite
    UI <-->|"REST /api/*"| Express
    UI <-->|"HTTPS Tiles & Map"| TileCDNs
    Express <-->|"Read/Write"| JSONCache
    Express <-->|"HTTP Local"| OllamaSrv
    Express <-->|"HTTPS"| OpenMeteo
    Express <-->|"HTTPS"| GroqCloud
    Express <-->|"HTTPS Service Role"| SupabaseDB
```
*Figure 4.2: Deployment Architecture Diagram*

## 4.3 Online-First with Offline-Fallback Strategy

Every data-fetching route in `routes/weather.js` and `routes/ai.js` follows a deterministic five-step fallback lifecycle:

1. **Timeout-Bounded Live Request:** Outbound `fetch` calls use `AbortController` timeouts (e.g., 4,000 ms for geocoding and air quality, 5,000 ms for forecasts, 7,000 ms for 6-month archive and 18-hub India alerts, 6,000 ms for Groq LLM, and 12,000 ms for Whisper transcription).
2. **Cache Hydration on Success:** Whenever a live Open-Meteo response succeeds, `utils/cache.js` updates the corresponding section (`lastForecast`, `lastAirQuality`, `lastHistory`, or `lastIndiaAlerts`) in `backend/offlineCache.json` with an ISO `fetchedAt` timestamp.
3. **Graceful Catch & Cache Lookup:** If the network is disconnected, DNS fails, or an upstream API returns a non-OK status or times out, the `catch` block invokes `readOfflineCache()`.
4. **Offline Metadata Tagging:** Cached payloads are returned with `offline: true`, `data_source: "offline-cache"`, `last_updated: fetchedAt`, and a descriptive `badge` string so the UI displays amber offline indicators and cache-age warnings (`<3h` fresh, `3–6h` aging, `>=6h` stale).
5. **Dual-Tier AI Fallback:** For `POST /api/ask`, if `askOnlineLLM()` throws (missing `GROQ_API_KEY`, timeout, or offline), `routes/ai.js` immediately invokes `askOllama()` against `http://localhost:11434/api/chat`. Only if both fail does the backend return HTTP `503`.

## 4.4 Data Flow for `POST /api/ask` and On-the-Fly City Detection

A common failure mode in weather assistants occurs when the dashboard is set to one city (e.g., Ahmedabad) but the user asks about a different city (e.g., *"Can I spray crops in Jalandhar tomorrow?"*). In `backend/routes/ai.js`, `extractMentionedCity(question)` applies a prepositional regex (`/\b(?:in|for|at|of|about)\s+([a-zA-Z]{3,}(?:\s+[a-zA-Z]{3,})?)/i`) filtered against `NON_CITY_WORDS` (such as `"today"`, `"rain"`, `"crops"`, `"spraying"`). If a distinct city name is detected, `fetchCityContextOnTheFly(cityName)` queries Open-Meteo Geocoding, Forecast, and Air Quality APIs and regenerates alerts for that city before constructing the grounded prompt. Figure 4.3 shows this complete sequence.

```mermaid
sequenceDiagram
    participant U as User / Assistant.jsx
    participant API as Express POST /api/ask
    participant Geo as Open-Meteo (Geo + Forecast + AQ)
    participant Cache as offlineCache.json
    participant Groq as Groq Cloud LLM
    participant Ollama as Local Ollama (llama3.2:1b)
    participant DB as Supabase user_queries

    U->>API: POST /api/ask (city, forecast, question, language)
    API->>Cache: readOfflineCache() (for fallback & 6M history)
    API->>API: extractMentionedCity(question)
    alt Mentioned city differs from active city
        API->>Geo: fetchCityContextOnTheFly(mentionedCity)
        Geo-->>API: Live forecast, AQ, generated alerts
    end
    API->>API: Build grounded systemPrompt + userPrompt
    API->>Groq: askOnlineLLM (6s timeout)
    alt Groq succeeds
        Groq-->>API: Answer + model name
        API->>DB: logUserQuery() (async, non-blocking)
        API-->>U: 200 JSON (provider: "online", offline: false)
    else Groq fails or offline
        API->>Ollama: askOllama (localhost:11434)
        alt Ollama succeeds
            Ollama-->>API: Answer (llama3.2:1b)
            API->>DB: logUserQuery()
            API-->>U: 200 JSON (provider: "offline-fallback", offline: true)
        else Ollama unreachable
            API-->>U: 503 JSON (error + offline instructions)
        end
    end
```
*Figure 4.3: Sequence Diagram of `POST /api/ask` with On-the-Fly City Detection and Offline Fallback*

## 4.5 Database Design (`supabase/schema.sql`)

Optional cloud persistence is defined in `supabase/schema.sql` using PostgreSQL with `pgcrypto` UUID generation and Row Level Security (RLS) enabled on both tables. Because no permissive `anon` policies are created, frontend clients cannot read or write directly; all database operations pass through the Express backend using `SUPABASE_SERVICE_ROLE_KEY`. Tables 4.1 and 4.2 document the columns, and Figure 4.4 presents the ER diagram.

**Table 4.1:** `user_queries` Table Schema (`supabase/schema.sql`)

| Column | Data Type | Constraints / Default | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `primary key default gen_random_uuid()` | Unique query record identifier |
| `city_name` | `text` | nullable | Resolved city name for the query |
| `latitude` | `numeric(10, 6)` | nullable | City latitude |
| `longitude` | `numeric(10, 6)` | nullable | City longitude |
| `question` | `text` | `not null` | User's natural-language question |
| `ai_answer` | `text` | nullable | Generated advisory response |
| `model_used` | `text` | `default 'llama3.2:1b'` | Cloud or local model identifier |
| `created_at` | `timestamptz` | `not null default now()` | Indexed descending (`idx_user_queries_created_at`) |

**Table 4.2:** `cached_forecasts` Table Schema (`supabase/schema.sql`)

| Column | Data Type | Constraints / Default | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `primary key default gen_random_uuid()` | Unique snapshot identifier |
| `city_name` | `text` | nullable | Location name |
| `latitude` | `numeric(10, 6)` | nullable | Location latitude |
| `longitude` | `numeric(10, 6)` | nullable | Location longitude |
| `forecast_json` | `jsonb` | nullable | Full Open-Meteo forecast payload |
| `fetched_at` | `timestamptz` | nullable | Indexed descending (`idx_cached_forecasts_fetched_at`) |
| `created_at` | `timestamptz` | `not null default now()` | Row insertion timestamp |

```mermaid
erDiagram
    user_queries {
        uuid id PK
        text city_name
        numeric latitude
        numeric longitude
        text question
        text ai_answer
        text model_used
        timestamptz created_at
    }

    cached_forecasts {
        uuid id PK
        text city_name
        numeric latitude
        numeric longitude
        jsonb forecast_json
        timestamptz fetched_at
        timestamptz created_at
    }
```
*Figure 4.4: Entity-Relationship (ER) Diagram of Supabase PostgreSQL Schema*

## 4.6 API Design

Table 4.3 summarizes all REST endpoints exposed by `backend/server.js`, `backend/routes/weather.js`, and `backend/routes/ai.js`.

**Table 4.3:** Backend REST API Endpoints Summary

| Endpoint | Method | Parameters / Body | Success Response | Error / Offline Behaviour |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `GET` | None | Health JSON & endpoint list | `500` on unexpected error |
| `/api/search-city` | `GET` | `city` (query) | Array of up to 5 city matches | Falls back to cached city + 18 `INDIA_HUBS`; `503` if none |
| `/api/reverse-geocode` | `GET` | `lat`, `lon` (query) | `{ name, admin1, country, source }` | Falls back to nearest `INDIA_HUBS` (~165 km) or `"Current Location"` |
| `/api/weather` | `GET` | `lat`, `lon`, `days`, `cityName` | `{ forecast, alerts, data_source, offline, last_updated }` | Serves `lastForecast` from cache (`offline: true`) or `503` |
| `/api/air-quality` | `GET` | `lat`, `lon`, `cityName` | `{ airQuality, data_source, offline, last_updated }` | Serves `lastAirQuality` from cache (`offline: true`) or `503` |
| `/api/air` | `GET` | `lat`, `lon` (query) | Raw OWM `air_pollution` JSON | `400` invalid coords, `503` if `OWM_KEY` missing, `502` upstream error |
| `/api/history` | `GET` | `lat`, `lon`, `cityName` | `{ summary, monthly, startDate, endDate, ... }` | Serves `lastHistory` from cache (`offline: true`) or `503` |
| `/api/india-alerts` | `GET` | None | `{ totalCities, summary, regions, ... }` | Serves `lastIndiaAlerts` from cache (`offline: true`) or `503` |
| `/api/cache-status` | `GET` | None | Cache flags + `ollama` status | Returns empty cache flags & `ollama.online: false` |
| `/api/ask` | `POST` | `{ city, forecast, airQuality, alerts, question, language }` | `{ answer, model, offline, provider, city, dataSource }` | `400` empty question; falls back to Ollama; `503` if both fail |
| `/api/transcribe` | `POST` | `{ audioBase64, mimeType, language }` | `{ text, model }` | `400` missing audio; `503` if `GROQ_API_KEY` missing or offline |
| `/api/chat-history` | `GET` | `limit` (1–50, default 20) | `{ count, history }` | Returns `{ count: 0, history: [] }` if Supabase unconfigured/offline |
| `/api/ai/status` | `GET` | None | Ollama status + `onlineProviderConfigured` | Returns `online: false` if Ollama unreachable |

## 4.7 Use-Case and Data Flow Diagrams

Figures 4.5, 4.6, and 4.7 illustrate the system use cases, Level-0 context DFD, and Level-1 DFD.

```mermaid
flowchart LR
    Farmer(["Farmer / End User"])

    UC1(["UC-01: Search or GPS Locate City"])
    UC2(["UC-02: View Weather & Agro Advisory"])
    UC3(["UC-03: Explore 3/7/16-Day Forecast"])
    UC4(["UC-04: Inspect Air Quality & Live Map"])
    UC5(["UC-05: Ask Multilingual AI / Voice"])
    UC6(["UC-06: Monitor 18-Hub India Alerts"])
    UC7(["UC-07: View 6-Month History & Spray Matrix"])
    UC8(["UC-08: Check Offline & Ollama Status"])

    Farmer --- UC1
    Farmer --- UC2
    Farmer --- UC3
    Farmer --- UC4
    Farmer --- UC5
    Farmer --- UC6
    Farmer --- UC7
    Farmer --- UC8
```
*Figure 4.5: System Use-Case Diagram*

```mermaid
flowchart LR
    User(["User"]) -->|"City, Voice/Text Query, Settings"| System(("0.0 WeatherGPT System"))
    System -->|"Forecasts, Alerts, Maps, AI Advice, Audio"| User
    OM(["Open-Meteo APIs"]) -->|"Weather, AQ, Geo, Archive JSON"| System
    Groq(["Groq Cloud"]) -->|"LLM Advice & Whisper Transcript"| System
    OWM(["OpenWeatherMap"]) -->|"Tile Overlays & Air Pollution"| System
    Ollama(["Local Ollama"]) -->|"Offline llama3.2:1b Inference"| System
    System <-->|"Query Logs & Forecast Snapshots"| Supa(["Supabase PostgreSQL"])
```
*Figure 4.6: Level-0 Context Data Flow Diagram (DFD)*

```mermaid
flowchart TD
    User(["User"]) -->|"City / GPS"| P1(("1.0 Location & Weather Sync"))
    P1 -->|"Forecast & AQ"| D1[("offlineCache.json")]
    P1 -->|"Weather + AQ Data"| P2(("2.0 Alert & Agro Rule Engine"))
    P2 -->|"10-Rule Alerts & Crop Advice"| User

    User -->|"Voice / Text Question"| P3(("3.0 Hybrid AI & Voice Engine"))
    D1 -->|"Fallback Context"| P3
    P3 <-->|"Online / Offline Inference"| ExtAI(["Groq Cloud / Local Ollama"])
    P3 -->|"Log Q&A"| Supa[("Supabase DB")]
    P3 -->|"Localized Advice"| User

    P4(("4.0 Analytics & Map Renderer")) -->|"6M Archive & 18-Hub Scan"| D1
    P1 -->|"Coordinates"| P4
    P4 -->|"Charts, Spray Matrix & Leaflet Map"| User
```
*Figure 4.7: Level-1 Data Flow Diagram (DFD)*

## 4.8 Frontend Design and Component Hierarchy

The frontend SPA (`src/App.jsx`) wraps the application in `MotionConfig`, `ThemeProvider` (`next-themes` with `attribute="data-theme"`, `storageKey="theme"`, `disableTransitionOnChange`), `WeatherProvider`, and `BrowserRouter`. Route-level code splitting with `React.lazy` defers loading of secondary pages and chart/map bundles. Table 4.4 lists all routes, and Figure 4.8 maps the component hierarchy.

**Table 4.4:** Frontend Routes and Page Mapping (`frontend/src/App.jsx`)

| Route Path | Component | Loading Strategy | Primary Purpose |
| :--- | :--- | :--- | :--- |
| `/` | `Dashboard` | Eager | Command center: search, current weather, AQI, agro advisory, quick AI, compact map, charts |
| `/forecast` | `Forecast` | `React.lazy` | 3/7/16-day outlook, hourly timeline, spray feasibility banner, 5-tab charts |
| `/air-quality` | `AirQualityPage` | `React.lazy` | US/EU AQI meter, 6 pollutant cards, full-size `WeatherMap`, AQI trend chart |
| `/assistant` | `Assistant` | `React.lazy` | Multilingual AI chat, voice recording/STT, TTS playback, Supabase chat history |
| `/alerts` | `AlertsPage` | `React.lazy` | 18-hub Pan-India monitor, Grid/Map (`IndiaAlertMap`) toggle, filters, sparklines, detail modal |
| `/history` | `HistoryPage` | `React.lazy` | 180-day seasonal trends, Recharts, 24h crop spray matrix, print report |
| `/offline-status` | `OfflineStatusPage` | `React.lazy` | Cache diagnostics, Ollama `localhost:11434` health, ping test, setup guide |

```mermaid
flowchart TD
    App["App (MotionConfig > ThemeProvider > WeatherProvider > BrowserRouter)"]
    App --> Shell["AppShell"]
    Shell --> Nav["Navbar (NavItem + ThemeToggle)"]
    Shell --> Toaster["Sonner Toaster"]
    Shell --> Main["Routes (Suspense)"]
    Shell --> MobileNav["MobileBottomNav"]

    Main --> Dash["Dashboard"]
    Main --> Fc["Forecast"]
    Main --> AQ["AirQualityPage"]
    Main --> AI["Assistant"]
    Main --> Al["AlertsPage"]
    Main --> Hist["HistoryPage"]
    Main --> Off["OfflineStatusPage"]

    Dash --> CS["CitySearch"]
    Dash --> WC["WeatherCard (UnifiedWindTile)"]
    Dash --> AQC["AirQualityCard"]
    Dash --> AAC["AgroAdvisoryCard"]
    Dash --> APW["AgroPestWidget"]
    Dash --> WM1["WeatherMap (compact)"]
    Dash --> Charts1["WeatherCharts"]

    AQ --> WM2["WeatherMap (full)"]
    Al --> IAM["IndiaAlertMap (d3-geo)"]
    Al --> MS["MiniSparkline"]
    Al --> AC["AlertCard"]
```
*Figure 4.8: Frontend Component Hierarchy Tree*

---

# CHAPTER 5 – IMPLEMENTATION

## 5.1 Deterministic Alert Engine (`backend/utils/alerts.js`)

Severity classification in WeatherGPT is strictly deterministic rather than delegated to the LLM. The function `generateAlerts({ current, daily, hourly, airQuality })` evaluates 10 meteorological and air-quality hazard categories and falls back to a green `"all-clear"` alert when no threshold is breached. Table 5.1 documents all rules and thresholds.

**Table 5.1:** Deterministic Alert Engine Rules (`backend/utils/alerts.js`)

| Rule ID | Category | Condition / Threshold | Severity | Color |
| :--- | :--- | :--- | :--- | :--- |
| `thunderstorm-lightning` | Convective Hazard | WMO `weather_code` in `[95, 96, 99]` now or within next 24h | `severe` | Red |
| `extreme-heat` / `apparent-heat-stress` / `high-heat` | Thermal Stress | `temp >= 42`°C (`severe`), `apparent_temperature >= 41`°C (`high`), or `temp >= 38`°C (`high`) | `severe` / `high` | Red / Orange |
| `frost-cold-wave` | Cold Wave / Frost | `minTemp <= 4`°C or `temp <= 4`°C | `high` | Orange |
| `dense-fog` | Visibility | WMO `[45, 48]` now or in hours 4–10 (`4 AM–10 AM`) | `moderate` | Yellow |
| `severe-rain` / `heavy-rain` / `moderate-rain` | Precipitation | `todayRain >= 30` or `tomorrowRain >= 30` or `rainNow >= 15` (`severe`); `>= 20` mm (`high`); `maxWeeklyRain >= 25` mm (`moderate`) | `severe` / `high` / `moderate` | Red / Orange / Yellow |
| `dry-spell-et0` | Dry Spell & ET0 | `(totalWeeklyRain < 2 && maxTemp >= 35)` or `et0Today >= 6` mm/day | `moderate` | Yellow |
| `severe-wind` / `strong-wind` | Wind & Drift | `windSpeed >= 60` km/h (`severe`); `>= 40` km/h (`high`) | `severe` / `high` | Red / Orange |
| `humidity-fungal` / `moderate-humidity` | Fungal Moisture | `humidity >= 85%` with rain (`high`); `humidity >= 80%` (`moderate`) | `high` / `moderate` | Orange / Yellow |
| `high-uv` / `moderate-uv` | Solar UV | `uvIndex >= 8` (`high`); `uvIndex >= 6` (`moderate`) | `high` / `moderate` | Orange / Yellow |
| `severe-aqi` / `high-aqi` | Air Pollution | `aqi > 200` (`severe`); `aqi > 150` (`high`) | `severe` / `high` | Red / Orange |
| `all-clear` | Safe Baseline | Triggered when `alerts.length === 0` | `low` | Green |

Excerpt 5.1 shows the thunderstorm and heat evaluation logic in `backend/utils/alerts.js`.

```javascript
// backend/utils/alerts.js
const hasThunderNow = [95, 96, 99].includes(currentCode);
const hasThunderSoon = next24hCodes.some((c) => [95, 96, 99].includes(c));
if (hasThunderNow || hasThunderSoon) {
  alerts.push({
    id: "thunderstorm-lightning",
    severity: "severe",
    color: "red",
    title: "Thunderstorm & Lightning Hazard",
    message: hasThunderNow
      ? "Active thunderstorm conditions detected in your area."
      : "Thunderstorm or hailstorm activity forecast within the next 24 hours.",
    action: "Stop open-field work immediately, stay away from isolated trees/metal poles, and disconnect electric irrigation pumps.",
  });
}
```
*Excerpt 5.1: Thunderstorm Hazard Detection (`backend/utils/alerts.js`)*

## 5.2 Deterministic Agro Rules & Thresholds (`frontend/src/utils/agroRules.js`)

Agricultural recommendations are computed client-side in `agroRules.js` using tunable constants in `AGRO_THRESHOLDS` (Table 5.2). The `findBestSprayWindow(hourly)` algorithm scans up to 48 hourly slots, filtering for daylight (`05:00` to `18:00`), calm wind (`< 10 km/h`), zero precipitation (`rain === 0`), low rain probability (`< 25%`), and moderate temperature (`< 35°C`), and selects the longest contiguous safe window (capped at a 3-hour display span).

**Table 5.2:** Deterministic Agro Advisory Thresholds (`frontend/src/utils/agroRules.js`)

| Constant | Value | Meaning |
| :--- | :--- | :--- |
| `SPRAY_MAX_WIND_KMH` | `10` | Maximum wind speed (km/h) to prevent foliar spray drift |
| `SPRAY_MAX_RAIN_PROB` | `25` | Maximum precipitation probability (%) allowed during spray window |
| `SPRAY_MAX_TEMP_C` | `35` | Maximum ambient temperature (°C) to limit chemical evaporation |
| `IRRIGATION_RAIN_SKIP_MM` | `5` | 3-day cumulative rainfall (mm) threshold to skip irrigation |
| `IRRIGATION_HIGH_ET0_MM` | `5` | Daily ET0 (mm/day) threshold indicating high evapotranspiration |
| `HARVEST_DRY_RAIN_MAX_MM` | `2` | 3-day rain ceiling (mm) for safe harvesting and threshing |

`computeAgroAdvisory({ forecast, cropId })` combines spray, irrigation, harvest, and 0–7 cm soil telemetry with crop-specific triggers across 6 supported crops (`CROPS`), summarized in Table 5.3.

**Table 5.3:** Supported Crops and Conditional Guidance Rules (`frontend/src/utils/agroRules.js`)

| Crop ID | Label | Trigger Condition & Specific Guidance |
| :--- | :--- | :--- |
| `wheat` | Wheat | `minTempToday <= 5` (frost watch); `rainNext3d > 5` (delay nitrogen top-dressing) |
| `rice` | Rice / Paddy | `rainNext3d < 2 && et0Today > 4.5` (maintain shallow standing water) |
| `cotton` | Cotton | `rainNext3d > 5` (inspect bolls for fungal rot and clear drainage) |
| `groundnut` | Groundnut | `soilMoisture > 0.35` (pause irrigation to prevent root/pod rot) |
| `mustard` | Mustard | `minTempToday <= 4` (frost risk; apply light evening irrigation) |
| `potato` | Potato | `minTempToday <= 4` (frost protection); `rainNext3d > 10` (late-blight monitoring) |

```javascript
// frontend/src/utils/agroRules.js
const ok =
  isDaylight &&
  wind < AGRO_THRESHOLDS.SPRAY_MAX_WIND_KMH &&
  rain === 0 &&
  rainProb < AGRO_THRESHOLDS.SPRAY_MAX_RAIN_PROB &&
  temp < AGRO_THRESHOLDS.SPRAY_MAX_TEMP_C;
```
*Excerpt 5.2: Hourly Spray-Window Eligibility Check (`frontend/src/utils/agroRules.js`)*

In addition, `AgroPestWidget.jsx` calculates rule-based risk percentages (`0–100%`) for Fungal Leaf Blight, Powdery/Downy Mildew, and Aphids & Whiteflies (`>70` High Risk, `>40` Moderate, else Low; `>60` recommends targeted treatment).

## 5.3 Local Offline Cache Manager (`backend/utils/cache.js`)

The cache manager persists four distinct snapshots in `backend/offlineCache.json`: `lastForecast`, `lastAirQuality`, `lastHistory`, and `lastIndiaAlerts`. Reads and writes use synchronous `fs.readFileSync` and `fs.writeFileSync` wrapped in `try/catch` blocks so malformed or missing files degrade gracefully to `{ lastForecast: null, lastAirQuality: null }`. `getCacheStatus()` returns boolean availability flags alongside metadata for `/api/cache-status`.

```javascript
// backend/utils/cache.js
export function saveCachedForecast({ city, latitude, longitude, forecast }) {
  try {
    const cache = readOfflineCache();
    cache.lastForecast = {
      city: city || cache.lastForecast?.city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: new Date().toISOString(),
      current: forecast.current || {},
      hourly: forecast.hourly || {},
      daily: forecast.daily || {},
      timezone: forecast.timezone || "auto",
    };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write forecast to offlineCache.json:", err.message);
  }
}
```
*Excerpt 5.3: Forecast Snapshot Persistence (`backend/utils/cache.js`)*

## 5.4 LLM Prompt Construction & Grounded System Prompt (`backend/routes/ai.js`)

Before calling either Groq or Ollama, `POST /api/ask` constructs a structured `systemPrompt` and `userPrompt`. The system prompt enforces five grounding rules: rely strictly on supplied meteorological values, state `"data unavailable"` when a metric is `"N/A"`, keep responses concise (2–5 sentences or bullet points), answer completely in the user's selected language (`LANGUAGE_NAMES`), and include actionable agricultural guidance whenever rain, wind, or heat stress is present. The `userPrompt` injects current conditions, today's and tomorrow's outlook, AQI/PM2.5/PM10, the cached 6-month seasonal summary, and active system alerts.

```javascript
// backend/routes/ai.js
const systemPrompt = `You are WeatherGPT — an intelligent agro-meteorological advisory assistant.
Your goal is to provide accurate, concise, and highly practical weather, farming, agro-chemical spraying, irrigation, and travel advice.

Rules:
1. Ground your answer strictly on the provided weather and air-quality data. Never invent or hallucinate meteorological values.
2. If specific data is missing or marked "N/A", state "data unavailable" for that metric.
3. Keep answers concise, clear, and direct (2 to 5 sentences or short bullet points).
4. ${languageInstruction}
5. If rain, high wind, or high heat is detected, always include practical farming/safety guidance (e.g. spray timing, fertilizer runoff risk, drainage, irrigation, outdoor labor precautions).`;
```
*Excerpt 5.4: Grounded Agro-Meteorological System Prompt (`backend/routes/ai.js`)*

## 5.5 Groq Cloud Client & Model Auto-Discovery (`backend/utils/onlineLlm.js`)

`askOnlineLLM()` sends chat completions to `https://api.groq.com/openai/v1/chat/completions` with a 6,000 ms `AbortController` timeout, `temperature: 0.3`, and `max_tokens: 600`. If `GROQ_MODEL` (default `"qwen/qwen3.8-27b"`) returns HTTP `400` or `404` due to model deprecation, `discoverGroqModel(apiKey)` queries `/openai/v1/models`, checks preferred candidates (`["qwen/qwen3.8-27b", "openai/gpt-oss-20b", "openai/gpt-oss-120b"]`), or selects the first non-Whisper/non-Guard text model and retries once. Optional TLS relaxation (`NODE_TLS_REJECT_UNAUTHORIZED = "0"`) is applied only when `ALLOW_INSECURE_TLS === "true"`.

```javascript
// backend/utils/onlineLlm.js
if (!res.ok) {
  if (res.status === 404 || res.status === 400) {
    const discovered = await discoverGroqModel(apiKey);
    if (discovered && discovered !== cachedGroqModel) {
      cachedGroqModel = discovered;
      return askOnlineLLM({ systemPrompt, userPrompt });
    }
  }
  const errText = await res.text();
  throw new Error(`Groq online API returned HTTP ${res.status}: ${errText}`);
}
```
*Excerpt 5.5: Automatic Groq Model Discovery on HTTP 400/404 (`backend/utils/onlineLlm.js`)*

## 5.6 Local Ollama Client (`backend/utils/ollama.js`)

When online inference fails, `askOllama()` posts to `OLLAMA_URL` (default `http://localhost:11434/api/chat`) using `OFFLINE_MODEL` (`llama3.2:1b`), `stream: false`, `temperature: 0.3`, and `num_ctx: 4096`. `checkOllamaStatus()` probes `OLLAMA_TAGS_URL` (`/api/tags`) with a 2,000 ms timeout to verify whether Ollama is running and whether the configured model is downloaded.

## 5.7 Dual Voice Input & Groq Whisper Transcription (`POST /api/transcribe`)

To handle browsers where client-side Web Speech API (`SpeechRecognition`) is blocked (e.g., Brave or restricted networks), both `CitySearch.jsx` and `Assistant.jsx` support fallback `MediaRecorder` audio capture. Recorded base64 audio (`webm`, `ogg`, or `mp4`) is posted to `POST /api/transcribe`, which forwards a multipart `FormData` payload to Groq's `whisper-large-v3-turbo` endpoint with a 12,000 ms timeout and optional language hint. For audio output, `Assistant.jsx` uses browser `window.speechSynthesis` (`rate: 0.95` for English, `0.9` for regional languages) with an Auto-Read toggle.

## 5.8 11-Language Localization (`frontend/src/i18n/translations.js`)

UI labels, localized speech locales, and suggested AI prompts (`SUGGESTED_QUESTIONS_BY_LANG`) are defined in `translations.js` across 11 Indian languages (Table 5.5). `WeatherContext` provides `t(key)` with English fallback.

**Table 5.5:** Supported Languages and Speech Locales (`frontend/src/i18n/translations.js`)

| Code | Language | Speech Locale | Code | Language | Speech Locale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `en` | English | `en-IN` | `te` | Telugu | `te-IN` |
| `hi` | Hindi | `hi-IN` | `gu` | Gujarati | `gu-IN` |
| `ta` | Tamil | `ta-IN` | `pa` | Punjabi | `pa-IN` |
| `or` | Odia | `or-IN` | `kn` | Kannada | `kn-IN` |
| `bn` | Bengali | `bn-IN` | `ml` | Malayalam | `ml-IN` |
| `mr` | Marathi | `mr-IN` | — | — | — |

## 5.9 Theme System & Liquefy Glass UI (`ThemeProvider.jsx`, `ThemeToggle.jsx`, `index.css`)

Theming is managed by `next-themes` inside `ThemeProvider.jsx` (`attribute="data-theme"`, `defaultTheme="system"`, `enableSystem`, `enableColorScheme`, `storageKey="theme"`, `disableTransitionOnChange`), paired with a `ThemeColorMetaSync` effect updating `<meta name="theme-color">` (`#070b14` dark, `#f4f6fb` light). All colors are defined as CSS variables in `index.css` under `:root, [data-theme="dark"]` and `[data-theme="light"]`, including `--liquid-chrome-bg`, `--liquid-rim`, and `--liquid-sheen` for frosted chrome surfaces (`header`, mobile bottom nav, autocomplete dropdown, and alert modal). `ThemeToggle.jsx` renders a `68×34px` Sun/Moon pill switch animated via `motion/react` spring physics (`stiffness: 400, damping: 28`), twinkling stars, and a `"D"` keyboard shortcut that ignores focused `input`, `textarea`, `select`, or `contenteditable` elements.

## 5.10 PWA Service Worker (`public/sw.js` & `manifest.webmanifest`)

`manifest.webmanifest` configures standalone mobile installation (`display: "standalone"`, `theme_color: "#f59e0b"`, `background_color: "#0a0e17"`). The service worker (`public/sw.js`) pre-caches `["/", "/index.html", "/manifest.webmanifest", "/weather-icon.svg"]` under `weathergpt-shell-v1`. During `fetch`, `/api` requests are bypassed directly to Express, while static assets and navigation requests use a network-first strategy with cache fallback.

## 5.11 Whole-India 18-Hub Alerts (`GET /api/india-alerts`, `AlertsPage.jsx`, `IndiaAlertMap.jsx`)

`GET /api/india-alerts` batches latitude/longitude arrays for 18 representative Indian hubs (`INDIA_HUBS` across North, West, Central, East, Northeast, and South) into a single Open-Meteo call (`forecast_days=3`). For each hub, it runs `generateAlerts()`, sorts by severity rank (`severe: 0, high: 1, moderate: 2, low: 3`), extracts a 12-point 48-hour sparkline (`MiniSparkline.jsx`), and caches the snapshot. On the frontend, `AlertsPage.jsx` syncs active filters (`tab`, `region`, `severity`, `q`, `onlyAlerts`, `view`) to URL query parameters, supports Grid and `d3-geo` Mercator SVG map (`IndiaAlertMap.jsx`) views, collapses safe hubs into an accordion, warns when cache age reaches `>= 6h` (`stale`), and enables browser push notifications and WhatsApp/clipboard sharing.

## 5.12 6-Month Climate History & 24-Hour Spray Planner (`GET /api/history`, `HistoryPage.jsx`)

`GET /api/history` queries Open-Meteo's Archive API (`archive-api.open-meteo.com`) for a 180-day window ending 2 days prior to today, aggregating daily max/min temperatures and rainfall (`>= 1.0 mm` counted as a rainy day) into monthly buckets and summary KPIs. `HistoryPage.jsx` renders monthly rainfall/temperature Recharts, supports print/PDF export, and builds a 24-hour crop spray planner matrix classified by Table 5.4.

**Table 5.4:** 24-Hour Crop Spray Planner Slot Classification (`HistoryPage.jsx`)

| Classification | Condition | Operational Reason |
| :--- | :--- | :--- |
| `AVOID` | `rain > 0 \|\| rainProb >= 40` | Rain wash-off risk |
| `AVOID` | `wind >= 15` km/h | High wind drift risk |
| `CAUTION` | `temp >= 35`°C | High evaporation loss |
| `SAFE` | All thresholds satisfied | Calm and dry spray window |

## 5.13 Live Weather & Air-Quality Map (`WeatherMap.jsx`, `useWeatherMapData.js`, `GET /api/air`)

`useWeatherMapData(lat, lon)` fetches Open-Meteo current weather and air-quality endpoints in parallel via `Promise.all` with `AbortController` cleanup, stale-request ID guards, partial-failure resilience (showing `"N/A"` for missing metrics rather than crashing), and 10-minute auto-refresh. `WeatherMap.jsx` renders OpenStreetMap base tiles, bundled Leaflet marker icons, a weather popup, an NO2-colored circle (`< 40` green, `40–80` orange, `> 80` red µg/m³) with a pollutant popup, `MapCenter` (`useMap`), optional OpenWeatherMap tile overlays (`VITE_OWM_KEY`: Rain, Clouds, Wind, Temperature, Pressure), an external Windy link (`rel="noopener noreferrer"`), and 4 summary stat cards. On the backend, `GET /api/air?lat=&lon=` proxies OpenWeatherMap's `air_pollution` endpoint using `process.env.OWM_KEY`.

---

# CHAPTER 6 – TESTING & VALIDATION

## 6.1 Existing Automated Tests (`frontend/tests/`)

The repository includes two Node.js built-in test runner (`node --test`) suites under `frontend/tests/` covering 9 implemented unit tests across dashboard domain logic and theme-toggle behavior (Table 6.1). All 9 tests pass when executed via `node --test frontend/tests/dashboard.test.mjs frontend/tests/theme-toggle.test.mjs`.

**Table 6.1:** Implemented Unit Tests (`frontend/tests/`)

| Test ID | File | Test Description | Status |
| :--- | :--- | :--- | :--- |
| **UT-01** | `dashboard.test.mjs` | `isNightInCity` returns `true` at 5:54 PM when sunset is 5:53 PM in `Asia/Kolkata` | Implemented (Passing) |
| **UT-02** | `dashboard.test.mjs` | `isNightInCity` returns `false` at 10:30 AM IST | Implemented (Passing) |
| **UT-03** | `dashboard.test.mjs` | `formatRelativeTime` classifies fresh (`<3h`), aging (`3–6h`), and stale (`>6h`) | Implemented (Passing) |
| **UT-04** | `dashboard.test.mjs` | `findBestSprayWindow` selects calm, dry daylight hours (`wind < 10`, `rain === 0`) | Implemented (Passing) |
| **UT-05** | `dashboard.test.mjs` | `computeAgroAdvisory` skips irrigation when heavy rain is expected | Implemented (Passing) |
| **UT-06** | `dashboard.test.mjs` | `formatTemp` and `formatWind` convert `°C/°F` and `km/h / m/s` accurately | Implemented (Passing) |
| **UT-07** | `theme-toggle.test.mjs` | Toggling switches `dark`/`light`, updates `aria-checked`/`aria-label`, and persists `"theme"` | Implemented (Passing) |
| **UT-08** | `theme-toggle.test.mjs` | `"D"` shortcut toggles theme on `BODY`, ignored in `INPUT` or with `Ctrl` | Implemented (Passing) |
| **UT-09** | `theme-toggle.test.mjs` | Clean fallback when `startViewTransition` is missing or `prefers-reduced-motion` is set | Implemented (Passing) |

## 6.2 Comprehensive Test Plan (Unit, Integration, API, UI, Offline, Cross-Browser, Accessibility)

To validate the entire full-stack application prior to production deployment, Table 6.2 defines a complete test plan. Tests not yet implemented in code are explicitly marked **Planned**.

**Table 6.2:** Comprehensive System Test Plan and Test Cases

| ID | Category | Description | Input / Precondition | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Unit (Backend) | `generateAlerts` thunderstorm & severe heat rules | `weather_code: 95`, `temp: 43` | Returns `severe` red alerts for both hazards | Planned |
| **TC-02** | Unit (Backend) | `extractMentionedCity` stop-word filtering | `"Can I spray crops tomorrow?"` | Returns `null` (does not treat `"tomorrow"` as city) | Planned |
| **TC-03** | Unit (Backend) | `extractMentionedCity` valid city extraction | `"Rain forecast in Jalandhar?"` | Returns `"Jalandhar"` | Planned |
| **TC-04** | API | `GET /api/weather` validation | Missing `lat` or `lon` | HTTP `400` with JSON error message | Planned |
| **TC-05** | API | `GET /api/weather` offline fallback | Network blocked; valid `offlineCache.json` | HTTP `200` with `offline: true`, `data_source: "offline-cache"` | Planned |
| **TC-06** | API | `GET /api/air` missing key handling | `OWM_KEY` unset on server | HTTP `503` `{ configured: false }` | Planned |
| **TC-07** | API | `POST /api/ask` cloud-to-local fallback | `GROQ_API_KEY` invalid/offline; Ollama running | HTTP `200` with `provider: "offline-fallback"` | Planned |
| **TC-08** | API | `POST /api/transcribe` missing audio | Empty request body | HTTP `400` `{ error: "audioBase64 is required" }` | Planned |
| **TC-09** | Integration | Reverse-geocode GPS flow | Coordinates `(31.25, 75.70)` | Resolves city name (`Phagwara` online or `Near Chandigarh` offline) | Planned |
| **TC-10** | UI | `WeatherMap` city re-centering & NO2 circle | City switched; `NO2 = 95 µg/m³` | Map re-centers to new `[lat, lon]`; circle turns red | Planned |
| **TC-11** | UI | `AlertsPage` filter & URL sync | Click `North` chip and `Severe` card | URL updates; grid filters to matching North hubs | Planned |
| **TC-12** | Offline Mode | Service worker shell & cached data | Browser DevTools set to Offline | App shell loads from `weathergpt-shell-v1`; cached weather renders | Planned |
| **TC-13** | Cross-Browser | Voice input on Brave vs Chrome/Edge | Click mic button on Brave (blocked Google Speech) | Falls back to `MediaRecorder` + `/api/transcribe` or shows notice | Planned |
| **TC-14** | Accessibility | Keyboard navigation & WCAG AA contrast | Tab through header, `ThemeToggle`, and alerts in Light & Dark | Visible focus rings; `aria-checked` updates; contrast >= 4.5:1 | Planned |

---

# CHAPTER 7 – RESULTS & DISCUSSION

## 7.1 Application Walkthrough and Visual Placeholders

WeatherGPT exposes seven primary user-facing views, each sharing unified `WeatherContext` state, dark/light Liquefy CSS tokens, and 11-language localization:

1. **Dashboard (`/`):** Displays active severe/high alert banners, `CitySearch` with debounced autocomplete, GPS reverse-geocoding, and dual voice input, followed by `WeatherCard` (night-aware sky indicator, compass wind dial, peak UV time, feels-like, humidity, precipitation, pressure, visibility, dew point), `AirQualityCard` (US AQI scale bar and 24h mini bars), `HourlyStrip`, `AgroAdvisoryCard` (6-crop selector and deterministic spray/irrigation/harvest tiles), Quick AI bar, `WeeklyForecastList`, `AgroPestWidget`, compact `WeatherMap`, and three Recharts visualizations.
   - **[INSERT SCREENSHOT: Dashboard page – dark theme]**
   - **[INSERT SCREENSHOT: Dashboard page – light theme]**
2. **Multi-Day Forecast (`/forecast`):** Allows switching between 3-, 7-, and 16-day horizons, inspecting day-by-day weather summaries, checking field spray feasibility (`wind > 25 km/h` or `rain > 5 mm`), and toggling five Recharts views.
   - **[INSERT SCREENSHOT: Multi-day Forecast page]**
3. **Air Quality & Live Map (`/air-quality`):** Presents the US/EU AQI status banner, 0–300+ scale bar, six pollutant cards (`PM2.5`, `PM10`, `O3`, `NO2`, `SO2`, `CO`), full-size interactive `WeatherMap` (500 px desktop height, NO2 color circle, marker/circle popups, optional OWM overlays, Windy external link), and `AirQualityChart`.
   - **[INSERT SCREENSHOT: Air Quality page with live WeatherMap]**
4. **Whole-India Alerts Monitor (`/alerts`):** Monitors 18 agro-climatic hubs via `GET /api/india-alerts`, offering Grid and `d3-geo` SVG Map (`IndiaAlertMap`) views, severity and region filters, 48-hour `MiniSparkline` risk curves, cache-age warnings (`>= 6h`), browser push notifications, and detail modals.
   - **[INSERT SCREENSHOT: Whole-India Alerts Monitor – Grid and SVG Map views]**
5. **6-Month Climate History & Spray Planner (`/history`):** Visualizes 180 days of Open-Meteo archive data via monthly rainfall and temperature charts, four KPI cards, print/PDF output, and a 24-hour crop spray matrix.
   - **[INSERT SCREENSHOT: 6-Month History & 24-Hour Spray Planner page]**
6. **AI Assistant (`/assistant`):** Provides persistent chat history (`localStorage` + Supabase `/api/chat-history`), 11-language selector, dual voice recording, TTS playback (`🔊 Listen` / Auto-Read), and automatic online-to-offline LLM fallback.
   - **[INSERT SCREENSHOT: AI Assistant page in regional language]**
7. **Offline Status & Diagnostics (`/offline-status`):** Reports live network state, `backend/offlineCache.json` availability, local Ollama `llama3.2:1b` status, and a one-click ping test.
   - **[INSERT SCREENSHOT: Offline Status & Diagnostics page]**

**[INSERT PERFORMANCE METRICS TABLE: Production build bundle sizes and API response timings]**

## 7.2 Strengths and Observed Limitations

**Observed Strengths:**
- **Zero-Hardware Scalability:** Relies entirely on open APIs and local software, eliminating sensor procurement and maintenance costs.
- **Safety-Critical Separation:** Deterministic rules (`alerts.js`, `agroRules.js`) compute hazard severities and spray windows independently, preventing generative AI hallucinations from corrupting safety thresholds.
- **Graceful Degradation:** Every weather, AQI, history, alert, and AI endpoint returns structured offline metadata rather than unhandled exceptions when connectivity drops.

**Observed Limitations:**
- **Single-City Server Cache:** `backend/offlineCache.json` overwrites `lastForecast`, `lastAirQuality`, and `lastHistory` whenever a new city is queried, limiting offline access to the most recent city only.
- **Synchronous File I/O:** `cache.js` uses `fs.writeFileSync`, which blocks the Node.js event loop briefly during writes and is not atomic under concurrent requests.
- **Regex-Based City Extraction:** `extractMentionedCity()` in `ai.js` uses a simple English prepositional pattern (`in/for/at/of/about`) and will not extract city names from non-English scripts or queries without prepositions.

---

# CHAPTER 8 – SECURITY, PRIVACY & ETHICAL CONSIDERATIONS

## 8.1 API Key Handling and Environment Isolation

Secret credentials—specifically `GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWM_KEY` (backend), and `VITE_OWM_KEY` (frontend)—are loaded exclusively from environment variables (`dotenv/config` on Express and `import.meta.env` on Vite). Both `.env` and `.env.local` are excluded from version control via `.gitignore`. Inspection of `backend/.env.example` and `frontend/.env.example` confirmed that only placeholder values are committed in the repository. Nevertheless, because `VITE_OWM_KEY` is embedded into client-side JavaScript bundles by Vite at build time, operators should restrict the OWM key by HTTP referrer in production or proxy tile requests through the backend.

## 8.2 CORS, Input Validation, and Rate Limiting

- **CORS Policy:** `backend/server.js` configures `app.use(cors({ origin: "*" }))`. While convenient for local development (`5173` -> `3000`), production deployments should restrict `origin` to the deployed frontend domain.
- **Input Validation:** Weather and map routes validate required `lat`, `lon`, `city`, `question`, and `audioBase64` parameters, returning HTTP `400` on missing or non-finite inputs, and clamp numeric parameters (`days` to `1–16`, `limit` to `1–50`).
- **Rate Limiting:** No server-side rate-limiting middleware (e.g., `express-rate-limit`) or security-header middleware (`helmet`) is currently installed. OpenWeatherMap's free tier (~60 calls/minute) and Groq API quotas could be exhausted without per-IP throttling.

## 8.3 TLS Relaxation Flag (`ALLOW_INSECURE_TLS`)

Both `backend/utils/onlineLlm.js` and `backend/routes/ai.js` support an optional `ALLOW_INSECURE_TLS=true` environment flag that sets `process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"` to accommodate campus or corporate SSL-inspecting proxies. Disabling TLS certificate verification weakens protection against man-in-the-middle attacks and must remain disabled (`false` or unset) in production environments.

## 8.4 Data Privacy and Supabase Logging

When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, `logUserQuery()` records the user's `city_name`, `latitude`, `longitude`, `question`, `ai_answer`, and `model_used` in `user_queries`. No user authentication, personally identifiable names, or phone numbers are collected, and RLS is enabled on both `user_queries` and `cached_forecasts` with no public `anon` policies.

## 8.5 Ethical AI, Hallucination Risk, and Offline Model Limits

Agricultural decisions (such as pesticide spraying or halting field labor during heat waves) carry direct financial and health consequences. WeatherGPT mitigates LLM hallucination by:
1. Computing hazard severities (`alerts.js`) and spray/irrigation rules (`agroRules.js`) deterministically before invoking any LLM.
2. Instructing the LLM in `systemPrompt` never to invent meteorological numbers and to report `"data unavailable"` for `"N/A"` fields.
3. Explicitly disclaiming on `AlertsPage.jsx` that alerts are *"Based on Open-Meteo forecast, not an official IMD warning"*.
4. Recognizing that the offline `llama3.2:1b` (1-billion-parameter) model has lower reasoning and multilingual fluency than larger cloud models (`qwen/qwen3.8-27b`), particularly for complex regional dialects.

---

# CHAPTER 9 – LIMITATIONS & FUTURE SCOPE

Table 9.1 presents a prioritized roadmap of technical limitations identified in the codebase and corresponding future enhancements. Notably, `README.md` and `translations.js` reference a **Mandi Bhav** crop-price module (`/mandi` and `/api/mandi`), which does **not** exist in the current implementation and is therefore categorized under Planned / Not Yet Implemented.

**Table 9.1:** Prioritized Limitations and Future Enhancement Roadmap

| Priority | Item | Current Gap in Code | Proposed Future Enhancement |
| :--- | :--- | :--- | :--- |
| **P1 (High)** | Multi-City Offline Cache | `cache.js` stores only one `lastForecast` / `lastAirQuality` / `lastHistory` | Key cache entries by `lat,lon` or city slug with LRU eviction (e.g., last 10 cities) |
| **P1 (High)** | Rate Limiting & Security Headers | `server.js` lacks `express-rate-limit` and `helmet`; `cors` uses `*` | Add `helmet`, per-IP rate limits on `/api/ask` and `/api/transcribe`, and strict `CORS_ORIGIN` |
| **P1 (High)** | Atomic & Async Cache Writes | `cache.js` uses synchronous `fs.writeFileSync` | Migrate to `fs.promises.writeFile` via temp-file + `fs.promises.rename` or SQLite/IndexedDB |
| **P2 (Medium)** | Backend Tests & CI Pipeline | Automated tests exist only in `frontend/tests/` (9 unit tests) | Add backend API/rule tests (`alerts.js`, `ai.js`, `weather.js`) and GitHub Actions CI |
| **P2 (Medium)** | Planned Mandi Bhav Module | Documented in `README.md` (`/mandi`, `/api/mandi`), not implemented | Implement `GET /api/mandi` and `MandiPage.jsx` with weather-correlated harvest pricing |
| **P2 (Medium)** | Structured City Extraction | `extractMentionedCity()` uses English regex prepositions only | Use lightweight NER or LLM JSON tool-calling for multilingual city extraction |
| **P3 (Low)** | Streaming AI Responses | `/api/ask` waits for full completion (`stream: false`) | Support Server-Sent Events (SSE) token streaming from Groq and Ollama |
| **P3 (Low)** | Push Notifications & Crop Profiles | Browser `Notification` works only while tab is open; 6 fixed crops | Add Web Push (VAPID) background alerts and soil/growth-stage crop profiles |
| **P3 (Low)** | Cloud/Edge Deployment | Configured for local host execution (`5173` / `3000` / `11434`) | Containerize with Docker Compose and deploy frontend + backend + Ollama edge node |

---

# CHAPTER 10 – CONCLUSION

WeatherGPT demonstrates that practical, multilingual, and offline-resilient agricultural weather intelligence can be delivered as a pure software web application without dedicated IoT sensor hardware. By combining Open-Meteo's open meteorological and archive APIs, deterministic 10-rule hazard and 48-hour spray-window engines, interactive React-Leaflet and `d3-geo` visualizations, 11-language voice and text support, and an automatic Groq-to-Ollama (`llama3.2:1b`) inference fallback pipeline, the system directly addresses connectivity, comprehension, and actionability barriers faced by farmers.

The separation of deterministic agronomic calculations from generative AI explanations ensures that safety-critical thresholds remain reliable both online and offline. While production hardening—such as multi-city caching, API rate limiting, backend test automation, and completion of the planned Mandi Bhav module—remains future work, the implemented system provides a solid, extensible foundation for offline-first agro-meteorological decision support.

---

# REFERENCES

[1] Open-Meteo, "Free Open-Source Weather API Documentation," 2024. [Online]. Available: https://open-meteo.com/en/docs

[2] Open-Meteo, "Air Quality API Documentation," 2024. [Online]. Available: https://open-meteo.com/en/docs/air-quality-api

[3] Groq, "GroqCloud API Documentation – Chat Completions & Whisper Audio," 2024. [Online]. Available: https://console.groq.com/docs/overview

[4] Ollama, "Ollama Local Large Language Model Runner," 2024. [Online]. Available: https://ollama.com/

[5] Meta AI, "React – A JavaScript Library for Building User Interfaces (v18)," 2024. [Online]. Available: https://react.dev/

[6] OpenJS Foundation, "Express – Fast, Unopinionated, Minimalist Web Framework for Node.js," 2024. [Online]. Available: https://expressjs.com/

[7] Supabase, "Supabase Documentation – PostgreSQL Database & Row Level Security," 2024. [Online]. Available: https://supabase.com/docs

[8] V. Agafonkin, "Leaflet – An Open-Source JavaScript Library for Interactive Maps," 2024. [Online]. Available: https://leafletjs.com/

[9] P. Le Cam, "React Leaflet – React Components for Leaflet Maps," 2024. [Online]. Available: https://react-leaflet.js.org/

[10] OpenStreetMap Contributors, "OpenStreetMap Tile Usage Policy," 2024. [Online]. Available: https://www.openstreetmap.org/copyright

[11] OpenWeatherMap, "Weather Maps 1.0 & Air Pollution API," 2024. [Online]. Available: https://openweathermap.org/api

[12] Recharts Group, "Recharts – A Redefined Chart Library Built with React and D3," 2024. [Online]. Available: https://recharts.org/

[13] MDN Web Docs, "Web Speech API & Service Worker API," Mozilla, 2024. [Online]. Available: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API

[14] W3C, "Progressive Web Apps & Web App Manifest," 2024. [Online]. Available: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps

---

# APPENDICES

## Appendix A: Full API Reference

All backend routes are mounted under `/api` in `backend/server.js` (except `GET /`):
- `GET /`: API health check and active endpoint list.
- `GET /api/search-city?city=<query>`: Searches Open-Meteo Geocoding (max 5 results); falls back offline to `lastForecast` + 18 `INDIA_HUBS`.
- `GET /api/reverse-geocode?lat=<num>&lon=<num>`: Resolves GPS coordinates via BigDataCloud; falls back offline to nearest hub in `INDIA_HUBS` (`<= 1.5°` squared distance) or `"Current Location"`.
- `GET /api/weather?lat=<num>&lon=<num>&days=<1-16>&cityName=<str>`: Fetches Open-Meteo forecast, computes `generateAlerts()`, persists to `offlineCache.json` and Supabase `cached_forecasts`.
- `GET /api/air-quality?lat=<num>&lon=<num>&cityName=<str>`: Fetches Open-Meteo Air Quality (`us_aqi`, `european_aqi`, `pm2_5`, `pm10`, `co`, `no2`, `so2`, `o3`, `uv_index`), persists to `offlineCache.json`.
- `GET /api/air?lat=<num>&lon=<num>`: Optional OpenWeatherMap `air_pollution` proxy using server-side `OWM_KEY`.
- `GET /api/history?lat=<num>&lon=<num>&cityName=<str>`: Aggregates 180-day Open-Meteo Archive data into monthly stats and KPIs, persists to `offlineCache.json`.
- `GET /api/india-alerts`: Batched forecast scan across 18 Indian hubs with severity sorting and 48h sparkline points, persists to `offlineCache.json`.
- `GET /api/cache-status`: Returns `offlineCache.json` availability flags and `checkOllamaStatus()`.
- `POST /api/ask`: Body `{ city, forecast, airQuality, alerts, question, language }`; detects mentioned city, queries Groq (`askOnlineLLM`), falls back to Ollama (`askOllama`), and logs to Supabase `user_queries`.
- `POST /api/transcribe`: Body `{ audioBase64, mimeType, language }`; transcribes via Groq `whisper-large-v3-turbo`.
- `GET /api/chat-history?limit=<1-50>`: Fetches recent chronological Q&A logs from Supabase `user_queries`.
- `GET /api/ai/status`: Returns Ollama reachability and `onlineProviderConfigured` boolean.

## Appendix B: Environment Variables Reference (Names Only)

**Table B.1:** Environment Variables Reference (Names Only — No Secret Values Included)

| Variable Name | Location | Required? | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | `backend/.env` | Optional (default `3000`) | Express HTTP server port |
| `OLLAMA_URL` | `backend/.env` | Optional (default `http://localhost:11434/api/chat`) | Local Ollama chat endpoint |
| `OLLAMA_TAGS_URL` | `backend/.env` | Optional (default `http://localhost:11434/api/tags`) | Local Ollama model list endpoint |
| `OFFLINE_MODEL` | `backend/.env` | Optional (default `llama3.2:1b`) | Local Ollama model identifier |
| `GROQ_API_KEY` | `backend/.env` | Optional (enables cloud AI & Whisper) | Groq Cloud API authentication key |
| `GROQ_MODEL` | `backend/.env` | Optional (default `qwen/qwen3.8-27b`) | Preferred Groq chat model |
| `ALLOW_INSECURE_TLS` | `backend/.env` | Optional (default unset) | Sets `NODE_TLS_REJECT_UNAUTHORIZED=0` when `"true"` |
| `SUPABASE_URL` | `backend/.env` | Optional | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | `backend/.env` | Optional | Server-side Supabase key bypassing RLS |
| `OWM_KEY` | `backend/.env` | Optional (enables `/api/air`) | OpenWeatherMap server-side API key |
| `VITE_OWM_KEY` | `frontend/.env.local` | Optional (enables map weather layers) | OpenWeatherMap client-side tile layer key |

## Appendix C: Folder Structure Tree

```text
weathergpt/
├── .gitignore
├── README.md
├── docs/
│   └── REPORT.md
├── supabase/
│   └── schema.sql
├── backend/
│   ├── .env.example
│   ├── offlineCache.json
│   ├── package.json
│   ├── server.js
│   ├── routes/
│   │   ├── ai.js
│   │   └── weather.js
│   └── utils/
│       ├── alerts.js
│       ├── cache.js
│       ├── ollama.js
│       ├── onlineLlm.js
│       └── supabase.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    ├── public/
    │   ├── manifest.webmanifest
    │   ├── sw.js
    │   └── weather-icon.svg
    ├── tests/
    │   ├── dashboard.test.mjs
    │   └── theme-toggle.test.mjs
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── components/
        │   ├── AgroAdvisoryCard.jsx
        │   ├── AgroPestWidget.jsx
        │   ├── AirQualityCard.jsx
        │   ├── AlertCard.jsx
        │   ├── CitySearch.jsx
        │   ├── ForecastCard.jsx
        │   ├── HourlyStrip.jsx
        │   ├── IndiaAlertMap.jsx
        │   ├── MiniSparkline.jsx
        │   ├── Skeleton.jsx
        │   ├── ThemeProvider.jsx
        │   ├── ThemeToggle.jsx
        │   ├── WeatherCard.jsx
        │   ├── WeatherMap.jsx
        │   ├── WeeklyForecastList.jsx
        │   ├── Charts/WeatherCharts.jsx
        │   └── ui/MagicPrimitives.jsx
        ├── context/WeatherContext.jsx
        ├── hooks/useWeatherMapData.js
        ├── i18n/translations.js
        ├── pages/
        │   ├── AirQualityPage.jsx
        │   ├── AlertsPage.jsx
        │   ├── Assistant.jsx
        │   ├── Dashboard.jsx
        │   ├── Forecast.jsx
        │   ├── HistoryPage.jsx
        │   └── OfflineStatusPage.jsx
        └── utils/
            ├── agroRules.js
            └── weatherCodes.js
```

## Appendix D: Setup and Run Guide

1. **Start Local Offline LLM (Ollama):**
   ```powershell
   ollama pull llama3.2:1b
   ollama serve
   ```
   *(On laptops with limited VRAM, set `OLLAMA_LLM_LIBRARY=cpu` and `CUDA_VISIBLE_DEVICES=-1` before `ollama serve`.)*
2. **Configure and Start Backend (`port 3000`):**
   ```powershell
   cd weathergpt/backend
   copy .env.example .env
   npm install
   node server.js
   ```
3. **Configure and Start Frontend (`port 5173`):**
   ```powershell
   cd weathergpt/frontend
   copy .env.example .env.local
   npm install
   npm run dev
   ```
4. **Run Unit Tests and Production Build:**
   ```powershell
   node --test weathergpt/frontend/tests/dashboard.test.mjs weathergpt/frontend/tests/theme-toggle.test.mjs
   cd weathergpt/frontend; npm run build
   ```

## Appendix E: Key Code Listings

Key excerpts are embedded in Chapter 5:
- **Excerpt 5.1:** Thunderstorm Hazard Detection (`backend/utils/alerts.js`)
- **Excerpt 5.2:** Hourly Spray-Window Eligibility Check (`frontend/src/utils/agroRules.js`)
- **Excerpt 5.3:** Forecast Snapshot Persistence (`backend/utils/cache.js`)
- **Excerpt 5.4:** Grounded Agro-Meteorological System Prompt (`backend/routes/ai.js`)
- **Excerpt 5.5:** Automatic Groq Model Discovery (`backend/utils/onlineLlm.js`)

## Appendix F: List of Placeholders Still to Fill

1. `[INSERT STUDENT NAME]` (Title Page, Certificate, Declaration)
2. `[INSERT REGISTRATION NUMBER]` (Title Page, Certificate, Declaration)
3. `[INSERT GUIDE NAME]` and `[INSERT GUIDE DESIGNATION]` (Title Page, Certificate, Declaration, Acknowledgement)
4. `[INSERT HOD NAME]` (Certificate, Acknowledgement)
5. `[INSERT DEPARTMENT NAME]`, `[INSERT UNIVERSITY / COLLEGE NAME]`, `[INSERT CITY, STATE]`, `[INSERT ACADEMIC YEAR]`, `[INSERT SUBMISSION MONTH, YEAR]`, `[INSERT DATE]`
6. `[INSERT EXTERNAL EXAMINER SIGNATURE PLACEHOLDER]` (Certificate)
7. `[CITATION NEEDED]` (Chapter 2 – IMD / Mausam and Kisan Suvidha / Meghdoot references)
8. `[INSERT SCREENSHOT: Dashboard page – dark theme]` (Chapter 7)
9. `[INSERT SCREENSHOT: Dashboard page – light theme]` (Chapter 7)
10. `[INSERT SCREENSHOT: Multi-day Forecast page]` (Chapter 7)
11. `[INSERT SCREENSHOT: Air Quality page with live WeatherMap]` (Chapter 7)
12. `[INSERT SCREENSHOT: Whole-India Alerts Monitor – Grid and SVG Map views]` (Chapter 7)
13. `[INSERT SCREENSHOT: 6-Month History & 24-Hour Spray Planner page]` (Chapter 7)
14. `[INSERT SCREENSHOT: AI Assistant page in regional language]` (Chapter 7)
15. `[INSERT SCREENSHOT: Offline Status & Diagnostics page]` (Chapter 7)
16. `[INSERT PERFORMANCE METRICS TABLE: Production build bundle sizes and API response timings]` (Chapter 7)
