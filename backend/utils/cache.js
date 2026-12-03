import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_FILE = path.join(__dirname, "..", "offlineCache.json");

/**
 * Reads data from offlineCache.json safely
 */
export function readOfflineCache() {
  try {
    if (!fs.existsSync(CACHE_FILE)) {
      const initial = { lastForecast: null, lastAirQuality: null, lastHistory: null, lastIndiaAlerts: null };
      fs.writeFileSync(CACHE_FILE, JSON.stringify(initial, null, 2), "utf-8");
      return initial;
    }
    const raw = fs.readFileSync(CACHE_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Failed to read offlineCache.json:", err.message);
    return { lastForecast: null, lastAirQuality: null, lastHistory: null, lastIndiaAlerts: null };
  }
}

/**
 * Saves forecast to offlineCache.json
 */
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
    console.log(`💾 Saved forecast to offline cache for ${cache.lastForecast.city}`);
  } catch (err) {
    console.error("Failed to write forecast to offlineCache.json:", err.message);
  }
}

/**
 * Saves air quality to offlineCache.json
 */
export function saveCachedAirQuality({ city, latitude, longitude, airQuality }) {
  try {
    const cache = readOfflineCache();
    cache.lastAirQuality = {
      city: city || cache.lastAirQuality?.city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: new Date().toISOString(),
      data: airQuality || {},
    };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8");
    console.log(`💾 Saved air quality to offline cache for ${cache.lastAirQuality.city}`);
  } catch (err) {
    console.error("Failed to write air quality to offlineCache.json:", err.message);
  }
}

/**
 * Saves 6-month historical weather summary to offlineCache.json
 */
export function saveCachedHistory({ city, latitude, longitude, history }) {
  try {
    const cache = readOfflineCache();
    cache.lastHistory = {
      city: city || cache.lastHistory?.city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: new Date().toISOString(),
      ...history,
    };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8");
    console.log(`💾 Saved 6-month history to offline cache for ${cache.lastHistory.city}`);
  } catch (err) {
    console.error("Failed to write history to offlineCache.json:", err.message);
  }
}

/**
 * Saves Whole-India regional alert snapshot to offlineCache.json
 */
export function saveCachedIndiaAlerts(indiaAlerts) {
  try {
    const cache = readOfflineCache();
    cache.lastIndiaAlerts = {
      ...indiaAlerts,
      fetchedAt: new Date().toISOString(),
    };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8");
    console.log(`💾 Saved Whole-India alerts (${indiaAlerts.regions?.length || 0} cities) to offline cache`);
  } catch (err) {
    console.error("Failed to write India alerts to offlineCache.json:", err.message);
  }
}

/**
 * Returns cache status summary
 */
export function getCacheStatus() {
  const cache = readOfflineCache();
  const hasForecast = Boolean(cache.lastForecast && cache.lastForecast.current);
  const hasAirQuality = Boolean(cache.lastAirQuality && cache.lastAirQuality.data);
  const hasHistory = Boolean(cache.lastHistory && cache.lastHistory.monthly);
  const hasIndiaAlerts = Boolean(cache.lastIndiaAlerts && cache.lastIndiaAlerts.regions);

  return {
    hasCache: hasForecast,
    hasAirQuality,
    hasHistory,
    hasIndiaAlerts,
    city: cache.lastForecast?.city || cache.lastAirQuality?.city || null,
    latitude: cache.lastForecast?.latitude ?? null,
    longitude: cache.lastForecast?.longitude ?? null,
    lastUpdated: cache.lastForecast?.fetchedAt || cache.lastAirQuality?.fetchedAt || null,
    forecast: cache.lastForecast || null,
    airQuality: cache.lastAirQuality || null,
    history: cache.lastHistory || null,
  };
}
