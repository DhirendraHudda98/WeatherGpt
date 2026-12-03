import { Router } from "express";
import { askOnlineLLM } from "../utils/onlineLlm.js";
import { askOllama, checkOllamaStatus } from "../utils/ollama.js";
import { readOfflineCache } from "../utils/cache.js";
import { logUserQuery, fetchRecentQueries } from "../utils/supabase.js";
import { generateAlerts } from "../utils/alerts.js";
import {
  askBodySchema,
  transcribeBodySchema,
  chatHistoryQuerySchema,
  formatZodError,
} from "../utils/validators.js";

const NON_CITY_WORDS = new Set([
  "today", "tomorrow", "tonight", "yesterday", "morning", "evening", "afternoon", "night",
  "rain", "weather", "forecast", "crops", "crop", "farm", "farming", "field", "fields",
  "irrigation", "spraying", "spray", "harvest", "harvesting", "wind", "heat", "cold",
  "humidity", "winter", "summer", "monsoon", "india", "hindi", "english", "tamil", "odia",
  "this", "next", "week", "month", "months", "days", "hours", "outdoor", "exercise", "air",
]);

function extractMentionedCity(question) {
  const match = question.match(/\b(?:in|for|at|of|about)\s+([a-zA-Z]{3,}(?:\s+[a-zA-Z]{3,})?)/i);
  if (!match) return null;
  const candidate = match[1].trim();
  const firstWord = candidate.split(/\s+/)[0].toLowerCase();
  if (NON_CITY_WORDS.has(firstWord)) return null;
  // Use first word if second word is a stop/weather word
  const parts = candidate.split(/\s+/);
  if (parts.length === 2 && NON_CITY_WORDS.has(parts[1].toLowerCase())) {
    return parts[0];
  }
  return candidate;
}

async function fetchCityContextOnTheFly(cityName) {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(t);
    if (!geoRes.ok) return null;
    const geoData = await geoRes.json();
    const place = geoData.results?.[0];
    if (!place) return null;

    const { latitude, longitude, name, admin1, country } = place;
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,surface_pressure,uv_index` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,et0_fao_evapotranspiration` +
      `&forecast_days=7&timezone=auto`;
    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}` +
      `&current=us_aqi,european_aqi,pm2_5,pm10&timezone=auto`;

    const [fRes, aRes] = await Promise.all([fetch(forecastUrl), fetch(aqUrl).catch(() => null)]);
    if (!fRes.ok) return null;
    const forecast = await fRes.json();
    const airQuality = aRes && aRes.ok ? await aRes.json() : null;
    const alerts = generateAlerts({ current: forecast.current, daily: forecast.daily, airQuality });

    return {
      cityLabel: `${name}${admin1 ? `, ${admin1}` : ""}${country ? `, ${country}` : ""}`,
      latitude,
      longitude,
      forecast,
      airQuality,
      alerts,
    };
  } catch {
    return null;
  }
}

const router = Router();

// ── GET /api/ai/status ───────────────────────────────────────────────────────
router.get("/ai/status", async (_req, res) => {
  const status = await checkOllamaStatus();
  res.json({
    ...status,
    onlineProviderConfigured: Boolean(process.env.GROQ_API_KEY),
  });
});

// ── GET /api/chat-history ────────────────────────────────────────────────────
// Returns recent Q&A history from Supabase (gracefully returns [] if offline)
router.get("/chat-history", async (req, res) => {
  const parsed = chatHistoryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { limit } = parsed.data;
  const rows = await fetchRecentQueries(limit);
  res.json({
    count: rows.length,
    history: rows,
  });
});

// ── POST /api/transcribe ────────────────────────────────────────────────────
// Accepts base64 audio from browser MediaRecorder -> Groq Whisper (works in Brave/Chrome/Edge/Firefox)
router.post("/transcribe", async (req, res) => {
  const parsed = transcribeBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { audioBase64, mimeType, language } = parsed.data;
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: "Cloud Whisper transcription not configured. Please type your question.",
      offline: true,
    });
  }

  try {
    if (
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_INSECURE_TLS === "true" &&
      process.env.NODE_TLS_REJECT_UNAUTHORIZED === undefined
    ) {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
    }

    const buffer = Buffer.from(audioBase64, "base64");
    const ext = mimeType.includes("mp4") ? "mp4" : mimeType.includes("ogg") ? "ogg" : "webm";
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), `voice.${ext}`);
    form.append("model", "whisper-large-v3-turbo");
    if (language && language !== "en") {
      form.append("language", language);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Whisper API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    return res.json({
      text: data.text?.trim() || "",
      model: "whisper-large-v3-turbo",
    });
  } catch (err) {
    console.warn("Audio transcription failed:", err.message);
    return res.status(503).json({
      error: "Voice transcription unavailable offline or blocked. Please type your question.",
      offline: true,
    });
  }
});

// ── POST /api/ask ───────────────────────────────────────────────────────────
// HYBRID: Online First -> Automatic Offline Local Fallback
router.post("/ask", async (req, res) => {
  const parsed = askBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const { city, forecast, airQuality, alerts, question, language } = parsed.data;

  // Load weather and location context (from payload or local offline cache)
  const cache = readOfflineCache();
  let activeForecast = forecast || cache.lastForecast;
  let activeAirQuality = airQuality || cache.lastAirQuality?.data;
  let activeAlerts = alerts;
  let resolvedCityName =
    city?.name || (typeof city === "string" ? city : null) || activeForecast?.city || "Unknown Location";
  let isOfflineWeatherSource = !forecast || !forecast.current || activeForecast?.fetchedAt !== undefined;
  let lastUpdated = activeForecast?.fetchedAt || cache.lastForecast?.fetchedAt || "Unknown";

  // Auto-detect if user asked about a DIFFERENT city (e.g. "in Jalandhar" while Dashboard is Ahmedabad)
  const mentionedCity = extractMentionedCity(question);
  if (mentionedCity && !resolvedCityName.toLowerCase().includes(mentionedCity.toLowerCase())) {
    const liveCityCtx = await fetchCityContextOnTheFly(mentionedCity);
    if (liveCityCtx) {
      activeForecast = liveCityCtx.forecast;
      activeAirQuality = liveCityCtx.airQuality;
      activeAlerts = liveCityCtx.alerts;
      resolvedCityName = liveCityCtx.cityLabel;
      isOfflineWeatherSource = false;
      lastUpdated = new Date().toISOString();
      console.log(`🌍 [AI] Auto-fetched live weather for mentioned city: ${resolvedCityName}`);
    }
  }

  // Meteorological variables
  const current = activeForecast?.current || {};
  const daily = activeForecast?.daily || {};
  const currentTemp = current.temperature_2m ?? "N/A";
  const apparentTemp = current.apparent_temperature ?? "N/A";
  const humidity = current.relative_humidity_2m ?? "N/A";
  const rainNow = current.precipitation ?? 0;
  const windSpeed = current.wind_speed_10m ?? "N/A";
  const uvIndex = current.uv_index ?? daily.uv_index_max?.[0] ?? "N/A";
  const pressure = current.surface_pressure ?? "N/A";

  const todayMax = daily.temperature_2m_max?.[0] ?? "N/A";
  const todayMin = daily.temperature_2m_min?.[0] ?? "N/A";
  const todayRain = daily.precipitation_sum?.[0] ?? 0;
  const todayRainProb = daily.precipitation_probability_max?.[0] ?? "N/A";

  const tomorrowMax = daily.temperature_2m_max?.[1] ?? "N/A";
  const tomorrowMin = daily.temperature_2m_min?.[1] ?? "N/A";
  const tomorrowRain = daily.precipitation_sum?.[1] ?? 0;
  const tomorrowRainProb = daily.precipitation_probability_max?.[1] ?? "N/A";

  const aqi = activeAirQuality?.current?.us_aqi ?? activeAirQuality?.current?.european_aqi ?? "N/A";
  const pm25 = activeAirQuality?.current?.pm2_5 ?? "N/A";
  const pm10 = activeAirQuality?.current?.pm10 ?? "N/A";

  // 6-Month historical summary (if cached)
  const hist = cache.lastHistory;
  const historySummaryText = hist?.summary
    ? `Last 6 Months (${hist.startDate} to ${hist.endDate}): Total Rain: ${hist.summary.totalRainMm} mm across ${hist.summary.rainyDays} rainy days, Avg Max Temp: ${hist.summary.avgMaxTemp}°C, Hottest: ${hist.summary.hottestTemp}°C (${hist.summary.hottestDate}), Coldest: ${hist.summary.coldestTemp}°C (${hist.summary.coldestDate}).`
    : "6-month historical archive not yet cached.";

  const activeAlertsList =
    Array.isArray(activeAlerts) && activeAlerts.length > 0
      ? activeAlerts.map((a) => `[${a.severity?.toUpperCase() || "ALERT"}] ${a.title}: ${a.message} -> Advice: ${a.action}`).join("\n")
      : "No active hazard alerts.";

  const LANGUAGE_NAMES = {
    hi: "Hindi (हिंदी)",
    ta: "Tamil (தமிழ்)",
    or: "Odia (ଓଡ଼ିଆ)",
    bn: "Bengali (বাংলা)",
    mr: "Marathi (मराठी)",
    te: "Telugu (తెలుగు)",
    gu: "Gujarati (ગુજરાતી)",
    pa: "Punjabi (ਪੰਜਾਬੀ)",
    kn: "Kannada (ಕನ್ನಡ)",
    ml: "Malayalam (മലയാളം)",
  };

  const targetLangName = LANGUAGE_NAMES[language];
  const languageInstruction = targetLangName
    ? `CRITICAL: The user has selected ${targetLangName}. Answer completely in clear, natural ${targetLangName} script using simple, practical vocabulary suitable for farmers.`
    : "Answer in clear English or simple conversational Hinglish when appropriate.";

  const systemPrompt = `You are WeatherGPT — an intelligent agro-meteorological advisory assistant.
Your goal is to provide accurate, concise, and highly practical weather, farming, agro-chemical spraying, irrigation, and travel advice.

Rules:
1. Ground your answer strictly on the provided weather and air-quality data. Never invent or hallucinate meteorological values.
2. If specific data is missing or marked "N/A", state "data unavailable" for that metric.
3. Keep answers concise, clear, and direct (2 to 5 sentences or short bullet points).
4. ${languageInstruction}
5. If rain, high wind, or high heat is detected, always include practical farming/safety guidance (e.g. spray timing, fertilizer runoff risk, drainage, irrigation, outdoor labor precautions).`;

  const userPrompt = `Location: ${resolvedCityName}
Data Source: ${isOfflineWeatherSource ? "Offline Cache (Saved: " + lastUpdated + ")" : "Live Open-Meteo API"}

Current Conditions:
- Temperature: ${currentTemp}°C (Feels like: ${apparentTemp}°C)
- Relative Humidity: ${humidity}%
- Current Rain: ${rainNow} mm
- Wind Speed: ${windSpeed} km/h
- Surface Pressure: ${pressure} hPa
- UV Index: ${uvIndex}

Today's Outlook:
- Max: ${todayMax}°C, Min: ${todayMin}°C
- Expected Rain: ${todayRain} mm (Rain probability: ${todayRainProb}%)

Tomorrow's Outlook:
- Max: ${tomorrowMax}°C, Min: ${tomorrowMin}°C
- Expected Rain: ${tomorrowRain} mm (Rain probability: ${tomorrowRainProb}%)

Air Quality:
- AQI: ${aqi}
- PM2.5: ${pm25} µg/m³, PM10: ${pm10} µg/m³

6-Month Seasonal Trend:
${historySummaryText}

Active System Alerts:
${activeAlertsList}

User Question: "${question}"

Please provide your short, practical advice now:`;

  // ── Step 1: Attempt Online Cloud LLM First ───────────────────────────────
  try {
    const onlineResult = await askOnlineLLM({ systemPrompt, userPrompt });
    console.log(`🌐 [AI] Online cloud inference succeeded (${onlineResult.model})`);

    logUserQuery({
      cityName: resolvedCityName,
      latitude: activeForecast?.latitude,
      longitude: activeForecast?.longitude,
      question,
      aiAnswer: onlineResult.answer,
      modelUsed: onlineResult.model,
    });

    return res.json({
      answer: onlineResult.answer,
      model: onlineResult.model,
      offline: false,
      provider: "online",
      city: resolvedCityName,
      dataSource: isOfflineWeatherSource ? "offline-cache" : "live",
      lastUpdated,
    });
  } catch (onlineError) {
    console.warn(`⚠️ Online LLM unavailable (${onlineError.message}). Falling back to local offline Ollama...`);
  }

  // ── Step 2: Automatic Offline Fallback to Local Ollama ────────────────────
  try {
    const offlineResult = await askOllama({ systemPrompt, userPrompt });
    console.log(`💾 [AI] Offline local inference succeeded (${offlineResult.model})`);

    logUserQuery({
      cityName: resolvedCityName,
      latitude: activeForecast?.latitude,
      longitude: activeForecast?.longitude,
      question,
      aiAnswer: offlineResult.answer,
      modelUsed: offlineResult.model,
    });

    return res.json({
      answer: offlineResult.answer,
      model: `${offlineResult.model} (Offline Local)`,
      offline: true,
      provider: "offline-fallback",
      city: resolvedCityName,
      dataSource: isOfflineWeatherSource ? "offline-cache" : "live",
      lastUpdated,
    });
  } catch (offlineError) {
    console.error("❌ Both online and offline LLMs failed:", offlineError.message);
    return res.status(503).json({
      answer:
        "Unable to generate response. Online network connection is unavailable and local offline Ollama is not running. Please start Ollama ('ollama serve') or reconnect to internet.",
      error: `Online error: Groq unreachable; Offline error: ${offlineError.message}`,
      offline: true,
      model: process.env.OFFLINE_MODEL || "llama3.2:1b",
    });
  }
});

export default router;
