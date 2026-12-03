import { Router } from "express";
import { generateAlerts } from "../utils/alerts.js";
import {
  readOfflineCache,
  getCityCache,
  saveCachedForecast,
  saveCachedAirQuality,
  saveCachedHistory,
  saveCachedIndiaAlerts,
  getCacheStatus,
} from "../utils/cache.js";
import { syncForecastToSupabase } from "../utils/supabase.js";
import { checkOllamaStatus } from "../utils/ollama.js";
import { logger } from "../utils/logger.js";
import {
  coordsQuerySchema,
  weatherQuerySchema,
  searchCityQuerySchema,
  formatZodError,
} from "../utils/validators.js";

const router = Router();

// ── GET /api/search-city?city=Delhi ─────────────────────────────────────────
router.get("/search-city", async (req, res) => {
  const parsed = searchCityQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const query = parsed.data.city;

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      query
    )}&count=5&language=en&format=json`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Geocoding API responded with HTTP ${response.status}`);
    }

    const data = await response.json();
    return res.json(data.results || []);
  } catch (err) {
    logger.warn({ err: err.message }, "Geocoding API fetch failed (likely offline)");

    const qLower = query.toLowerCase();
    const matches = [];

    // 1. Check last cached forecast city
    const cache = await readOfflineCache();
    if (cache.lastForecast?.city && cache.lastForecast.city.toLowerCase().includes(qLower)) {
      matches.push({
        id: 999999,
        name: cache.lastForecast.city,
        latitude: cache.lastForecast.latitude,
        longitude: cache.lastForecast.longitude,
        country: "India (Cached)",
        admin1: "Offline Cache",
        timezone: cache.lastForecast.timezone || "Asia/Kolkata",
      });
    }

    // 2. Match against built-in 18 Pan-India hubs for instant offline search
    for (const hub of INDIA_HUBS) {
      if (
        (hub.name.toLowerCase().includes(qLower) || hub.state.toLowerCase().includes(qLower)) &&
        !matches.some((m) => m.name.toLowerCase() === hub.name.toLowerCase())
      ) {
        matches.push({
          id: Math.round(hub.lat * 1000),
          name: hub.name,
          latitude: hub.lat,
          longitude: hub.lon,
          country: "India (Offline Directory)",
          admin1: hub.state,
          timezone: "Asia/Kolkata",
        });
      }
    }

    if (matches.length > 0) {
      return res.json(matches.slice(0, 5));
    }

    return res.status(503).json({
      error: "City not found in offline directory. Try Delhi, Mumbai, Patna, Jaipur, Pune, or reconnect to internet.",
      offline: true,
    });
  }
});

// ── GET /api/reverse-geocode?lat=31.25&lon=75.70 ────────────────────────────
router.get("/reverse-geocode", async (req, res) => {
  const parsed = coordsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { lat, lon } = parsed.data;

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Reverse geocoding HTTP ${response.status}`);
    }

    const data = await response.json();
    const name = data.city || data.locality || data.principalSubdivision;
    if (name) {
      return res.json({
        name,
        admin1: data.principalSubdivision || "",
        country: data.countryName || "GPS",
        source: "reverse-geocode",
      });
    }
    throw new Error("No locality returned");
  } catch (err) {
    // Offline fallback: find nearest hub in INDIA_HUBS
    let nearest = null;
    let bestDistSq = Infinity;
    for (const hub of INDIA_HUBS) {
      const dLat = hub.lat - lat;
      const dLon = hub.lon - lon;
      const distSq = dLat * dLat + dLon * dLon;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = hub;
      }
    }

    // ~1.5 deg (~165km) threshold
    if (nearest && bestDistSq <= 2.25) {
      return res.json({
        name: `Near ${nearest.name}`,
        admin1: nearest.state,
        country: "India (Offline GPS)",
        source: "offline-nearest-hub",
      });
    }

    return res.json({
      name: "Current Location",
      admin1: "Local",
      country: "GPS",
      source: "fallback",
    });
  }
});

// ── GET /api/air?lat=&lon= (Optional OpenWeatherMap Air Pollution source) ──
router.get("/air", async (req, res) => {
  const parsed = coordsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { lat, lon } = parsed.data;

  const owmKey = process.env.OWM_KEY;
  if (!owmKey) {
    return res.status(503).json({
      error: "OWM_KEY is not configured on the server.",
      configured: false,
    });
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&appid=${encodeURIComponent(owmKey)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return res.status(502).json({
        error: `OpenWeatherMap Air Pollution API responded with HTTP ${response.status}`,
      });
    }

    const data = await response.json();
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      error: `Failed to reach OpenWeatherMap Air Pollution API: ${err.message}`,
    });
  }
});

// ── GET /api/weather?lat=28.61&lon=77.23&days=7 ──────────────────────────────
router.get("/weather", async (req, res) => {
  const parsed = weatherQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const { lat, lon, days: forecastDays, cityName } = parsed.data;

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?` +
      `latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,` +
      `precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,` +
      `surface_pressure,is_day,uv_index,cloud_cover,visibility,dew_point_2m` +
      `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,` +
      `precipitation,wind_speed_10m,weather_code,uv_index,soil_temperature_6cm,soil_moisture_0_to_7cm` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,` +
      `precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunrise,sunset,et0_fao_evapotranspiration` +
      `&forecast_days=${forecastDays}` +
      `&temperature_unit=celsius&wind_speed_unit=kmh&timezone=auto`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const forecastRes = await fetch(forecastUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!forecastRes.ok) {
      throw new Error(`Open-Meteo API returned HTTP ${forecastRes.status}`);
    }

    const forecast = await forecastRes.json();
    const resolvedCity = cityName || req.query.city || "Selected Location";

    // Save successful forecast to local offline cache
    await saveCachedForecast({
      city: resolvedCity,
      latitude: lat,
      longitude: lon,
      forecast,
    });

    // Optionally sync metadata to Supabase
    syncForecastToSupabase({
      cityName: resolvedCity,
      latitude: lat,
      longitude: lon,
      forecastJson: forecast,
      fetchedAt: new Date().toISOString(),
    });

    const alerts = generateAlerts({
      current: forecast.current,
      daily: forecast.daily,
      hourly: forecast.hourly,
    });

    return res.json({
      forecast,
      alerts,
      data_source: "open-meteo",
      offline: false,
      last_updated: new Date().toISOString(),
      city: resolvedCity,
      latitude: Number(lat),
      longitude: Number(lon),
    });
  } catch (err) {
    logger.warn({ err: err.message }, "Weather API failed; attempting offline cache fallback");

    const cityEntry = await getCityCache(lat, lon);
    const cache = await readOfflineCache();
    const cached = cityEntry?.forecast?.current ? cityEntry.forecast : cache.lastForecast;
    if (cached && cached.current) {
      const alerts = generateAlerts({
        current: cached.current,
        daily: cached.daily,
        hourly: cached.hourly,
      });

      return res.json({
        forecast: cached,
        alerts,
        data_source: "offline-cache",
        offline: true,
        last_updated: cached.fetchedAt,
        city: cached.city,
        latitude: cached.latitude,
        longitude: cached.longitude,
        badge: "Offline Mode — using last cached forecast",
        warning: `Network unavailable. Serving forecast saved on ${new Date(
          cached.fetchedAt
        ).toLocaleString()}`,
      });
    }

    return res.status(503).json({
      error: "No cached forecast available. Please connect to internet once to download weather data.",
      offline: true,
      details: err.message,
    });
  }
});

// ── GET /api/air-quality?lat=28.61&lon=77.23 ────────────────────────────────
router.get("/air-quality", async (req, res) => {
  const parsed = coordsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { lat, lon, cityName } = parsed.data;

  try {
    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?` +
      `latitude=${lat}&longitude=${lon}` +
      `&current=european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index` +
      `&hourly=pm10,pm2_5,us_aqi,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone` +
      `&timezone=auto`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const aqRes = await fetch(aqUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!aqRes.ok) {
      throw new Error(`Open-Meteo Air Quality API returned HTTP ${aqRes.status}`);
    }

    const data = await aqRes.json();
    const resolvedCity = cityName || req.query.city || "Selected Location";

    await saveCachedAirQuality({
      city: resolvedCity,
      latitude: lat,
      longitude: lon,
      airQuality: data,
    });

    return res.json({
      airQuality: data,
      data_source: "open-meteo",
      offline: false,
      last_updated: new Date().toISOString(),
    });
  } catch (err) {
    logger.warn({ err: err.message }, "Air quality API failed; checking offline cache");
    const cityEntry = await getCityCache(lat, lon);
    const cache = await readOfflineCache();
    const cachedAq = cityEntry?.airQuality?.data ? cityEntry.airQuality : cache.lastAirQuality;
    if (cachedAq && cachedAq.data) {
      return res.json({
        airQuality: cachedAq.data,
        data_source: "offline-cache",
        offline: true,
        last_updated: cachedAq.fetchedAt,
        badge: "Offline Mode — using last cached air quality",
      });
    }

    return res.status(503).json({
      error: "Air quality data unavailable offline. No cached air quality data found.",
      offline: true,
    });
  }
});

// ── GET /api/cache-status ───────────────────────────────────────────────────
router.get("/cache-status", async (_req, res) => {
  const cacheStatus = await getCacheStatus();
  const ollamaStatus = await checkOllamaStatus();

  return res.json({
    ...cacheStatus,
    ollama: ollamaStatus,
  });
});

// ── GET /api/history?lat=28.61&lon=77.23&cityName=Delhi ─────────────────────
// Fetches last 6 months (180 days) from Open-Meteo Archive API with offline fallback
router.get("/history", async (req, res) => {
  const parsed = coordsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { lat, lon, cityName } = parsed.data;

  const resolvedCity = cityName || "Selected Location";

  // Open-Meteo archive lags ~2 days behind today; compute 180-day window ending 2 days ago
  const endDateObj = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  const startDateObj = new Date(endDateObj.getTime() - 180 * 24 * 60 * 60 * 1000);
  const formatDateIso = (d) => d.toISOString().slice(0, 10);
  const startDate = formatDateIso(startDateObj);
  const endDate = formatDateIso(endDateObj);

  try {
    const archiveUrl =
      `https://archive-api.open-meteo.com/v1/archive?` +
      `latitude=${lat}&longitude=${lon}` +
      `&start_date=${startDate}&end_date=${endDate}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&timezone=auto`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const response = await fetch(archiveUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Open-Meteo Archive API returned HTTP ${response.status}`);
    }

    const raw = await response.json();
    const daily = raw.daily || {};
    const times = daily.time || [];
    const maxTemps = daily.temperature_2m_max || [];
    const minTemps = daily.temperature_2m_min || [];
    const rains = daily.precipitation_sum || [];

    // Aggregate into monthly buckets
    const monthMap = new Map();
    let totalRainMm = 0;
    let rainyDays = 0;
    let hottestTemp = -Infinity;
    let hottestDate = null;
    let coldestTemp = Infinity;
    let coldestDate = null;
    let validTempDays = 0;
    let sumMaxTemp = 0;

    times.forEach((dateStr, i) => {
      const monthKey = dateStr.slice(0, 7); // YYYY-MM
      const tMax = maxTemps[i];
      const tMin = minTemps[i];
      const rain = rains[i] ?? 0;

      if (!monthMap.has(monthKey)) {
        const dt = new Date(dateStr + "T00:00:00");
        const label = dt.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
        monthMap.set(monthKey, {
          monthKey,
          month: label,
          sumMax: 0,
          sumMin: 0,
          count: 0,
          totalRain: 0,
          rainyDays: 0,
          hotDays: 0,
        });
      }

      const bucket = monthMap.get(monthKey);
      if (tMax !== null && tMax !== undefined) {
        bucket.sumMax += tMax;
        bucket.count += 1;
        sumMaxTemp += tMax;
        validTempDays += 1;
        if (tMax >= 38) bucket.hotDays += 1;
        if (tMax > hottestTemp) {
          hottestTemp = tMax;
          hottestDate = dateStr;
        }
      }
      if (tMin !== null && tMin !== undefined) {
        bucket.sumMin += tMin;
        if (tMin < coldestTemp) {
          coldestTemp = tMin;
          coldestDate = dateStr;
        }
      }

      bucket.totalRain += rain;
      totalRainMm += rain;
      if (rain >= 1.0) {
        bucket.rainyDays += 1;
        rainyDays += 1;
      }
    });

    const monthly = Array.from(monthMap.values()).map((b) => ({
      monthKey: b.monthKey,
      month: b.month,
      avgMaxTemp: b.count > 0 ? Number((b.sumMax / b.count).toFixed(1)) : null,
      avgMinTemp: b.count > 0 ? Number((b.sumMin / b.count).toFixed(1)) : null,
      totalRainMm: Number(b.totalRain.toFixed(1)),
      rainyDays: b.rainyDays,
      hotDays: b.hotDays,
    }));

    const historyPayload = {
      startDate,
      endDate,
      daysAnalyzed: times.length,
      summary: {
        totalRainMm: Number(totalRainMm.toFixed(1)),
        rainyDays,
        avgMaxTemp: validTempDays > 0 ? Number((sumMaxTemp / validTempDays).toFixed(1)) : null,
        hottestTemp: hottestTemp !== -Infinity ? Number(hottestTemp.toFixed(1)) : null,
        hottestDate,
        coldestTemp: coldestTemp !== Infinity ? Number(coldestTemp.toFixed(1)) : null,
        coldestDate,
      },
      monthly,
    };

    await saveCachedHistory({
      city: resolvedCity,
      latitude: lat,
      longitude: lon,
      history: historyPayload,
    });

    return res.json({
      city: resolvedCity,
      latitude: Number(lat),
      longitude: Number(lon),
      data_source: "open-meteo-archive",
      offline: false,
      last_updated: new Date().toISOString(),
      ...historyPayload,
    });
  } catch (err) {
    logger.warn({ err: err.message }, "Archive API failed; checking offline history cache");
    const cityEntry = await getCityCache(lat, lon);
    const cache = await readOfflineCache();
    const cachedHist = cityEntry?.history?.monthly ? cityEntry.history : cache.lastHistory;
    if (cachedHist && cachedHist.monthly) {
      return res.json({
        ...cachedHist,
        data_source: "offline-cache",
        offline: true,
        last_updated: cachedHist.fetchedAt,
        badge: "Offline Mode — using last cached 6-month history",
      });
    }

    return res.status(503).json({
      error: "6-month historical weather unavailable offline. Connect once to download archive data.",
      offline: true,
    });
  }
});

// ── Representative Pan-India Agro & Meteorological Hubs ─────────────────────
const INDIA_HUBS = [
  { name: "New Delhi", state: "Delhi", region: "North", lat: 28.6139, lon: 77.209 },
  { name: "Chandigarh", state: "Punjab/Haryana", region: "North", lat: 30.7333, lon: 76.7794 },
  { name: "Lucknow", state: "Uttar Pradesh", region: "North", lat: 26.8467, lon: 80.9462 },
  { name: "Jaipur", state: "Rajasthan", region: "North", lat: 26.9124, lon: 75.7873 },
  { name: "Srinagar", state: "Jammu & Kashmir", region: "North", lat: 34.0837, lon: 74.7973 },
  { name: "Mumbai", state: "Maharashtra", region: "West", lat: 19.076, lon: 72.8777 },
  { name: "Ahmedabad", state: "Gujarat", region: "West", lat: 23.0225, lon: 72.5714 },
  { name: "Pune", state: "Maharashtra", region: "West", lat: 18.5204, lon: 73.8567 },
  { name: "Bhopal", state: "Madhya Pradesh", region: "Central", lat: 23.2599, lon: 77.4126 },
  { name: "Nagpur", state: "Maharashtra", region: "Central", lat: 21.1458, lon: 79.0882 },
  { name: "Kolkata", state: "West Bengal", region: "East", lat: 22.5726, lon: 88.3639 },
  { name: "Patna", state: "Bihar", region: "East", lat: 25.5941, lon: 85.1376 },
  { name: "Bhubaneswar", state: "Odisha", region: "East", lat: 20.2961, lon: 85.8245 },
  { name: "Guwahati", state: "Assam", region: "Northeast", lat: 26.1445, lon: 91.7362 },
  { name: "Chennai", state: "Tamil Nadu", region: "South", lat: 13.0827, lon: 80.2707 },
  { name: "Bengaluru", state: "Karnataka", region: "South", lat: 12.9716, lon: 77.5946 },
  { name: "Hyderabad", state: "Telangana", region: "South", lat: 17.385, lon: 78.4867 },
  { name: "Kochi", state: "Kerala", region: "South", lat: 9.9312, lon: 76.2673 },
];

const SEVERITY_RANK = { severe: 0, high: 1, moderate: 2, medium: 2, low: 3 };

// ── GET /api/india-alerts ───────────────────────────────────────────────────
// Batched Pan-India alert scan via Open-Meteo with offline fallback
router.get("/india-alerts", async (_req, res) => {
  const lats = INDIA_HUBS.map((c) => c.lat).join(",");
  const lons = INDIA_HUBS.map((c) => c.lon).join(",");

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?` +
      `latitude=${lats}&longitude=${lons}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,uv_index` +
      `&hourly=temperature_2m,precipitation` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration` +
      `&forecast_days=3&timezone=Asia%2FKolkata`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Open-Meteo India batch returned HTTP ${response.status}`);
    }

    const batch = await response.json();
    const items = Array.isArray(batch) ? batch : [batch];

    const regions = INDIA_HUBS.map((hub, idx) => {
      const data = items[idx] || {};
      const cityAlerts = generateAlerts({
        current: data.current,
        daily: data.daily,
        hourly: data.hourly,
      });

      const sortedAlerts = [...cityAlerts].sort(
        (a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9)
      );
      const topAlert = sortedAlerts[0] || {
        severity: "low",
        color: "green",
        title: "Optimal Weather Conditions",
        message: "Normal weather parameters.",
        action: "Safe for routine farming.",
      };

      // Sample every 4 hours over next 48h (12 points) for compact sparkline
      const hTimes = data.hourly?.time?.slice(0, 48) || [];
      const hTemps = data.hourly?.temperature_2m?.slice(0, 48) || [];
      const hRains = data.hourly?.precipitation?.slice(0, 48) || [];
      const points = [];
      for (let i = 0; i < Math.min(48, hTimes.length); i += 4) {
        points.push({
          t: hTimes[i]?.slice(11, 16) || `${i}h`,
          temp: hTemps[i] ?? data.current?.temperature_2m ?? 25,
          rain: hRains[i] ?? 0,
        });
      }
      let peakIdx = 0;
      let maxScore = -1;
      points.forEach((pt, i) => {
        const score = pt.rain * 5 + Math.abs(pt.temp - 25);
        if (score > maxScore) {
          maxScore = score;
          peakIdx = i;
        }
      });

      return {
        name: hub.name,
        state: hub.state,
        region: hub.region,
        latitude: hub.lat,
        longitude: hub.lon,
        temp: data.current?.temperature_2m ?? null,
        humidity: data.current?.relative_humidity_2m ?? null,
        wind: data.current?.wind_speed_10m ?? null,
        rainToday: data.daily?.precipitation_sum?.[0] ?? 0,
        topSeverity: topAlert.severity,
        topAlert,
        alerts: sortedAlerts,
        sparkline48: { points, peakIdx },
        updatedAt: new Date().toISOString(),
      };
    });

    regions.sort((a, b) => {
      const diff = (SEVERITY_RANK[a.topSeverity] ?? 9) - (SEVERITY_RANK[b.topSeverity] ?? 9);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

    const summary = regions.reduce(
      (acc, r) => {
        if (r.topSeverity === "severe") acc.severe += 1;
        else if (r.topSeverity === "high") acc.high += 1;
        else if (r.topSeverity === "moderate" || r.topSeverity === "medium") acc.moderate += 1;
        else acc.low += 1;
        return acc;
      },
      { severe: 0, high: 0, moderate: 0, low: 0 }
    );

    const payload = {
      totalCities: regions.length,
      summary,
      regions,
    };

    await saveCachedIndiaAlerts(payload);

    return res.json({
      ...payload,
      data_source: "open-meteo",
      offline: false,
      last_updated: new Date().toISOString(),
    });
  } catch (err) {
    logger.warn({ err: err.message }, "India alerts batch failed; checking offline cache");
    const cache = await readOfflineCache();
    if (cache.lastIndiaAlerts && cache.lastIndiaAlerts.regions) {
      return res.json({
        ...cache.lastIndiaAlerts,
        data_source: "offline-cache",
        offline: true,
        last_updated: cache.lastIndiaAlerts.fetchedAt,
        badge: "Offline Mode — using last cached Pan-India alerts",
      });
    }

    return res.status(503).json({
      error: "Whole-India alerts unavailable offline. Connect once to download national weather scan.",
      offline: true,
    });
  }
});

// ── GET /api/mandi (Sample Reference Crop Prices + 72h Harvest Advisory) ────
const REFERENCE_MANDI_CROPS = [
  { crop: "Wheat", hindi: "गेहूँ", minPrice: 2275, maxPrice: 2580, unit: "INR / Quintal", moistureLimit: "12%" },
  { crop: "Paddy", hindi: "धान", minPrice: 2183, maxPrice: 2450, unit: "INR / Quintal", moistureLimit: "17%" },
  { crop: "Mustard", hindi: "सरसों", minPrice: 5450, maxPrice: 5950, unit: "INR / Quintal", moistureLimit: "8%" },
  { crop: "Tomato", hindi: "टमाटर", minPrice: 1100, maxPrice: 2400, unit: "INR / Quintal", moistureLimit: "Perishable" },
  { crop: "Onion", hindi: "प्याज", minPrice: 1650, maxPrice: 2800, unit: "INR / Quintal", moistureLimit: "Cure dry" },
  { crop: "Potato", hindi: "आलू", minPrice: 1200, maxPrice: 1950, unit: "INR / Quintal", moistureLimit: "Dry skin" },
];

router.get("/mandi", async (_req, res) => {
  const cache = await readOfflineCache();
  const daily = cache.lastForecast?.daily || {};
  const current = cache.lastForecast?.current || {};
  const rain72h = (daily.precipitation_sum || []).slice(0, 3).reduce((a, b) => a + (b || 0), 0);
  const humidity = current.relative_humidity_2m ?? null;
  const wind = current.wind_speed_10m ?? null;

  let harvestAdvice = "Dry 72h outlook — favorable for harvesting, sun-drying, and Mandi transport.";
  if (rain72h >= 5) {
    harvestAdvice = `Rain expected (${rain72h.toFixed(1)} mm in 72h) — cover grain/produce with tarpaulin and delay open-air threshing.`;
  } else if (humidity !== null && humidity >= 80) {
    harvestAdvice = `High humidity (${humidity}%) — dry grain thoroughly before bagging to prevent storage spoilage.`;
  } else if (wind !== null && wind >= 35) {
    harvestAdvice = `Strong wind (${wind} km/h) — secure lightweight produce and tarpaulins during Mandi transit.`;
  }

  return res.json({
    isReferenceData: true,
    notice: "Sample reference price ranges for demonstration only — NOT live Agmarknet/e-NAM market prices.",
    city: cache.lastForecast?.city || "Selected Region",
    telemetry72h: {
      rain72hMm: Number(rain72h.toFixed(1)),
      humidityPct: humidity,
      windKmh: wind,
      harvestAdvice,
    },
    crops: REFERENCE_MANDI_CROPS,
    last_updated: cache.lastForecast?.fetchedAt || new Date().toISOString(),
  });
});

export default router;
