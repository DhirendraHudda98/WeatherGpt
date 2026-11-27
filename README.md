# 🌤 WeatherGPT — AI Weather Intelligence, Alerts & Agro Advisory System

A complete full-stack IoT + AI web application combining Open-Meteo forecast data, live ESP32 sensor readings, Supabase historical storage, and an LLM-powered chat assistant.

---

## 📁 Project Structure

```
weathergpt/
├── backend/              Node.js + Express API server
│   ├── routes/
│   │   ├── weather.js    /api/search-city, /api/weather, /api/alerts
│   │   ├── sensor.js     /api/sensor, /api/sensor/latest, /api/sensor/history
│   │   └── ai.js         /api/ask  (LLM chat endpoint)
│   ├── utils/
│   │   ├── alerts.js     Rule-based alert engine
│   │   └── supabase.js   Supabase client
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── frontend/             React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Forecast.jsx
│   │   │   ├── SensorPage.jsx
│   │   │   ├── Assistant.jsx
│   │   │   └── AlertsPage.jsx
│   │   ├── components/
│   │   │   ├── CitySearch.jsx
│   │   │   ├── WeatherCard.jsx
│   │   │   ├── ForecastCard.jsx
│   │   │   ├── SensorCard.jsx
│   │   │   ├── AlertCard.jsx
│   │   │   ├── Skeleton.jsx
│   │   │   └── Charts/WeatherCharts.jsx
│   │   ├── hooks/
│   │   │   ├── useWeather.js
│   │   │   ├── useSensor.js
│   │   │   └── useChat.js
│   │   └── utils/weatherCodes.js
│   ├── package.json
│   └── vite.config.js
├── esp32/
│   └── weather_station.ino   Complete Arduino sketch
├── supabase/
│   └── schema.sql            Postgres tables + RLS
└── README.md
```

---

## ⚡ Quick Start

### 1. Prerequisites
- Node.js 18+ ([nodejs.org](https://nodejs.org))
- A Supabase account ([supabase.com](https://supabase.com)) — free tier is enough
- A Groq API key ([console.groq.com](https://console.groq.com)) — free tier, no credit card

---

### 2. Supabase Database Setup

1. Go to [supabase.com](https://supabase.com) → New project.
2. Open **SQL Editor** and paste the contents of `supabase/schema.sql`. Run it.
3. Go to **Settings → API**:
   - Copy **Project URL** → `SUPABASE_URL`
   - Copy **service_role** secret → `SUPABASE_SERVICE_ROLE_KEY`

---

### 3. Backend Setup

```bash
cd weathergpt/backend
npm install
cp .env.example .env
# Edit .env — fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GROQ_API_KEY
npm run dev
```

Backend runs on **http://localhost:3000**

---

### 4. Frontend Setup

```bash
cd weathergpt/frontend
npm install
npm run dev
```

Frontend runs on **http://localhost:5173**
*(Vite automatically proxies /api calls to localhost:3000)*

---

### 5. ESP32 Setup

1. Install **Arduino IDE** + ESP32 board support.
2. Install libraries via Library Manager:
   - `Adafruit BME280 Library`
   - `Adafruit Unified Sensor`
   - `ArduinoJson` (v6)
3. Open `esp32/weather_station.ino`.
4. Edit the configuration block at the top:
   ```cpp
   const char* WIFI_SSID     = "YOUR_WIFI";
   const char* WIFI_PASSWORD = "YOUR_PASSWORD";
   const char* BACKEND_URL   = "http://192.168.1.X:3000/api/sensor";
   ```
5. Upload to ESP32. Open Serial Monitor at 115200 baud.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/search-city?city=Delhi` | Geocoding — returns top 5 city matches |
| GET | `/api/weather?lat=28.61&lon=77.23&days=7` | Forecast + sensor + alerts |
| GET | `/api/alerts?lat=28.61&lon=77.23` | Rule-based weather alerts only |
| POST | `/api/sensor` | ESP32 posts sensor JSON |
| GET | `/api/sensor/latest` | Latest sensor reading |
| GET | `/api/sensor/history?range=24h` | History (24h / 7d / 30d) |
| POST | `/api/ask` | AI chat — `{ question, city, lat, lon }` |

---

## 🤖 LLM Provider Options

Edit `LLM_PROVIDER` in `backend/.env`:

| Provider | Key | Model | Free Tier |
|----------|-----|-------|-----------|
| `groq` | `GROQ_API_KEY` | llama3-8b-8192 | ✅ Yes |
| `openai` | `OPENAI_API_KEY` | gpt-4o-mini | 💳 Credit |
| `gemini` | `GEMINI_API_KEY` | gemini-1.5-flash | ✅ Yes |

---

## 🌡 Hardware Wiring

| ESP32 Pin | Component |
|-----------|-----------|
| 3.3V | BME280 VCC |
| GND | BME280 GND |
| GPIO21 (SDA) | BME280 SDA |
| GPIO22 (SCL) | BME280 SCL |
| GPIO34 | Rain gauge signal (INPUT_PULLUP) |
| GND | Rain gauge GND |

---

## 🚀 Deployment

### Backend (Render / Railway)

1. Push `weathergpt/backend` to a GitHub repo.
2. Create a **Web Service** on [render.com](https://render.com) or [railway.app](https://railway.app).
3. Set **Build command**: `npm install`
4. Set **Start command**: `node server.js`
5. Add all environment variables from `.env`.

### Frontend (Vercel / Netlify)

1. Push `weathergpt/frontend` to GitHub.
2. Import on [vercel.com](https://vercel.com).
3. Create a `.env` in Vercel with:
   ```
   VITE_API_URL=https://your-backend-url.onrender.com
   ```
4. Update `vite.config.js` proxy OR set `VITE_API_URL` in `src/hooks/useWeather.js`.

---

## 🧪 Testing

### Manual API tests (curl)

```bash
# City search
curl "http://localhost:3000/api/search-city?city=Mumbai"

# Weather forecast
curl "http://localhost:3000/api/weather?lat=19.07&lon=72.87&days=7"

# Simulate ESP32 POST
curl -X POST http://localhost:3000/api/sensor \
  -H "Content-Type: application/json" \
  -d '{"device_id":"weather_station_01","temperature":29.4,"humidity":68,"pressure":1008.2,"rain_mm":3.5}'

# Sensor latest
curl "http://localhost:3000/api/sensor/latest"

# AI chat
curl -X POST http://localhost:3000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"Will it rain tomorrow?","city":"Delhi","lat":28.61,"lon":77.23}'

# Alerts
curl "http://localhost:3000/api/alerts?lat=28.61&lon=77.23"
```

---

## 🔮 Future Improvements

1. **PWA support** — offline caching via service worker
2. **IMD alert integration** — scrape/parse official India Meteorological Department bulletins
3. **Push notifications** — alert users via browser notifications or Telegram bot
4. **Multiple devices** — device selector dropdown in sensor page
5. **ML crop disease prediction** — combine humidity + temperature + rainfall into disease risk model
6. **Map view** — Leaflet map showing city pin and sensor location
7. **User authentication** — Supabase Auth for personalized saved cities and history
8. **Deep-sleep ESP32** — battery-powered sensor with deep sleep between readings
9. **Soil moisture sensor** — capacitive sensor reading integrated into sensor page
10. **WebSocket live updates** — real-time sensor data push without polling

---

## 📄 License

MIT — free for college projects, hackathons, and portfolios.

Weather data: [Open-Meteo](https://open-meteo.com) (CC BY 4.0, free for non-commercial use — no API key required)
