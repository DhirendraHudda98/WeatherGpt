import { generateAlerts } from "./alerts.js";

export const NON_CITY_WORDS = new Set([
  "today", "tomorrow", "tonight", "yesterday", "morning", "evening", "afternoon", "night",
  "rain", "weather", "forecast", "crops", "crop", "farm", "farming", "field", "fields",
  "irrigation", "spraying", "spray", "harvest", "harvesting", "wind", "heat", "cold",
  "humidity", "winter", "summer", "monsoon", "india", "hindi", "english", "tamil", "odia",
  "this", "next", "week", "month", "months", "days", "hours", "outdoor", "exercise", "air",
  "my", "our", "your", "the", "a", "an", "here", "there", "what", "about", "wheat", "rice",
  "paddy", "cotton", "mustard", "potato", "groundnut", "tomato", "onion", "soil", "water",
]);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function appearsAsWholeWord(text, candidate) {
  if (!text || !candidate) return false;
  const rx = new RegExp(`\\b${escapeRegex(candidate.trim())}\\b`, "i");
  return rx.test(text);
}

/**
 * Extracts plausible city candidates from a user question while filtering out
 * common agricultural, temporal, and stop words.
 */
export function extractCityCandidates(question) {
  if (!question || typeof question !== "string") return [];
  const candidates = [];
  const seen = new Set();

  const prepMatches = question.matchAll(
    /\b(?:in|for|at|of|about|near)\s+([a-zA-Z]{3,}(?:\s+[a-zA-Z]{3,})?)/gi
  );

  for (const m of prepMatches) {
    const raw = m[1].trim();
    const parts = raw.split(/\s+/).filter((w) => !NON_CITY_WORDS.has(w.toLowerCase()));
    if (parts.length === 0) continue;

    // Prefer single word if two-word phrase starts/ends with stop words, else try both
    const cleaned = parts.join(" ");
    if (!NON_CITY_WORDS.has(cleaned.toLowerCase()) && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      candidates.push(cleaned);
    }
    if (parts.length === 2 && !seen.has(parts[0].toLowerCase())) {
      seen.add(parts[0].toLowerCase());
      candidates.push(parts[0]);
    }
  }

  return candidates;
}

export async function defaultGeocodePlace(cityName) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 5000);
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(t);
    if (!geoRes.ok) return null;
    const geoData = await geoRes.json();
    return geoData.results?.[0] || null;
  } catch {
    clearTimeout(t);
    return null;
  }
}

/**
 * Only resolves a different city if:
 * 1) A candidate is not in NON_CITY_WORDS and appears as a whole word in the question,
 * 2) It differs from the active dashboard city, AND
 * 3) Geocoding returns a place whose name also appears as a whole word in the question.
 */
export async function resolveMentionedCity(question, activeCityName = "", geocodeFn = defaultGeocodePlace) {
  const candidates = extractCityCandidates(question);
  for (const candidate of candidates) {
    if (activeCityName && activeCityName.toLowerCase().includes(candidate.toLowerCase())) {
      return null;
    }
    if (!appearsAsWholeWord(question, candidate)) continue;

    const place = await geocodeFn(candidate);
    if (!place?.name) continue;
    if (NON_CITY_WORDS.has(place.name.toLowerCase())) continue;

    // Require whole-word match between resolved place name and the question
    if (appearsAsWholeWord(question, place.name)) {
      return place;
    }
  }
  return null;
}

export async function fetchCityContextOnTheFly(cityName, geocodeFn = defaultGeocodePlace) {
  try {
    const place = await geocodeFn(cityName);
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
