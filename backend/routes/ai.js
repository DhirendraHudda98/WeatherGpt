import { Router } from "express";
import { askOnlineLLM } from "../utils/onlineLlm.js";
import { askOllama, checkOllamaStatus } from "../utils/ollama.js";
import { readOfflineCache } from "../utils/cache.js";
import { logUserQuery, fetchRecentQueries } from "../utils/supabase.js";
import { logger } from "../utils/logger.js";
import { resolveMentionedCity, fetchCityContextOnTheFly } from "../utils/cityResolver.js";
import { disasterContextForPrompt } from "../utils/disasters.js";
import {
  askBodySchema,
  transcribeBodySchema,
  chatHistoryQuerySchema,
  formatZodError,
} from "../utils/validators.js";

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
// Returns recent Q&A history for the caller's anonymous X-Session-Id
router.get("/chat-history", async (req, res) => {
  const parsed = chatHistoryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }
  const sessionId = req.get("x-session-id")?.trim() || null;
  if (!sessionId) {
    return res.json({ count: 0, history: [] });
  }
  const { limit } = parsed.data;
  const rows = await fetchRecentQueries(limit, sessionId);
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
  const { city, forecast, airQuality, alerts, question, language, crop, stream } = parsed.data;

  // Load weather and location context (from payload or local offline cache)
  const sessionId = req.get("x-session-id")?.trim() || null;
  let cache = {};
  try {
    cache = await readOfflineCache();
  } catch (err) {
    logger.warn({ err: err.message }, "Failed to read offline cache in /ask");
  }
  let activeForecast = forecast || cache.lastForecast;
  let activeAirQuality = airQuality || cache.lastAirQuality?.data;
  let activeAlerts = alerts;
  let resolvedCityName =
    city?.name || (typeof city === "string" ? city : null) || activeForecast?.city || "Unknown Location";
  let isOfflineWeatherSource = !forecast || !forecast.current || activeForecast?.fetchedAt !== undefined;
  let lastUpdated = activeForecast?.fetchedAt || cache.lastForecast?.fetchedAt || "Unknown";

  // Auto-detect if user asked about a DIFFERENT city with whole-word geocoding verification
  try {
    const mentionedPlace = await resolveMentionedCity(question, resolvedCityName);
    if (mentionedPlace) {
      const liveCityCtx = await fetchCityContextOnTheFly(mentionedPlace.name);
      if (liveCityCtx) {
        activeForecast = liveCityCtx.forecast;
        activeAirQuality = liveCityCtx.airQuality;
        activeAlerts = liveCityCtx.alerts;
        resolvedCityName = liveCityCtx.cityLabel;
        isOfflineWeatherSource = false;
        lastUpdated = new Date().toISOString();
        logger.info({ city: resolvedCityName }, "Auto-fetched live weather for mentioned city");
      }
    }
  } catch (err) {
    logger.warn({ err: err.message }, "City resolution failed in /ask; continuing with active city");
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

  const disasterSummary = disasterContextForPrompt(
    cache.lastDisasters,
    city?.latitude ?? activeForecast?.latitude,
    city?.longitude ?? activeForecast?.longitude
  );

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
Target Crop: ${crop || "General"}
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

Disaster, Earthquake, Flood & NDMA SACHET Screening (automated, unofficial):
${disasterSummary}
Note: Give a calm, practical safety answer without creating panic. Always remind the user to follow official NDMA, IMD, INCOIS, and local authority instructions for emergencies.

User Question: "${question}"

Please provide your short, practical advice now:`;

  // ── Step 1: Attempt Online Cloud LLM First ───────────────────────────────
  try {
    const onlineResult = await askOnlineLLM({ systemPrompt, userPrompt });
    logger.info({ model: onlineResult.model }, "Online cloud inference succeeded");

    logUserQuery({
      sessionId,
      cityName: resolvedCityName,
      latitude: activeForecast?.latitude,
      longitude: activeForecast?.longitude,
      question,
      aiAnswer: onlineResult.answer,
      modelUsed: onlineResult.model,
    });

    const payload = {
      answer: onlineResult.answer,
      model: onlineResult.model,
      offline: false,
      provider: "online",
      city: resolvedCityName,
      dataSource: isOfflineWeatherSource ? "offline-cache" : "live",
      lastUpdated,
    };

    if (stream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ chunk: payload.answer })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true, ...payload })}\n\n`);
      return res.end();
    }

    return res.json(payload);
  } catch (onlineError) {
    logger.warn({ err: onlineError.message }, "Online LLM unavailable; falling back to local Ollama");
  }

  // ── Step 2: Automatic Offline Fallback to Local Ollama ────────────────────
  try {
    const offlineResult = await askOllama({ systemPrompt, userPrompt });
    logger.info({ model: offlineResult.model }, "Offline local inference succeeded");

    logUserQuery({
      sessionId,
      cityName: resolvedCityName,
      latitude: activeForecast?.latitude,
      longitude: activeForecast?.longitude,
      question,
      aiAnswer: offlineResult.answer,
      modelUsed: offlineResult.model,
    });

    const payload = {
      answer: offlineResult.answer,
      model: `${offlineResult.model} (Offline Local)`,
      offline: true,
      provider: "offline-fallback",
      city: resolvedCityName,
      dataSource: isOfflineWeatherSource ? "offline-cache" : "live",
      lastUpdated,
    };

    if (stream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ chunk: payload.answer })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true, ...payload })}\n\n`);
      return res.end();
    }

    return res.json(payload);
  } catch (offlineError) {
    logger.error({ err: offlineError.message }, "Both online and offline LLMs failed");
    return res.status(503).json({
      answer:
        "Unable to generate response. Online network connection is unavailable and local offline Ollama is not running. Please start Ollama ('ollama serve') or reconnect to internet.",
      error: "AI services unavailable (cloud unreachable and local Ollama offline).",
      offline: true,
      model: process.env.OFFLINE_MODEL || "llama3.2:1b",
    });
  }
});

export default router;
