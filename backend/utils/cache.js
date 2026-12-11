import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "./logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_CACHE_FILE = process.env.VERCEL
  ? path.join("/tmp", "offlineCache.json")
  : path.join(__dirname, "..", "offlineCache.json");
export const MAX_CITIES = 20;
export const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getCacheFilePath(overridePath) {
  return overridePath || process.env.CACHE_FILE_PATH || DEFAULT_CACHE_FILE;
}

export function makeCityKey(lat, lon) {
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) return null;
  return `${nLat.toFixed(2)},${nLon.toFixed(2)}`;
}

function emptyCache() {
  return {
    lastForecast: null,
    lastAirQuality: null,
    lastHistory: null,
    lastIndiaAlerts: null,
    lastDisasters: null,
    cities: {},
  };
}

// Mutex write queue to serialize concurrent writes and prevent JSON corruption
let writeQueue = Promise.resolve();
let lastMonotonicMs = 0;

function nextIsoTimestamp() {
  const now = Date.now();
  lastMonotonicMs = now > lastMonotonicMs ? now : lastMonotonicMs + 1;
  return new Date(lastMonotonicMs).toISOString();
}

function enqueueWrite(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

async function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpFile = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}`;
  const payload = JSON.stringify(data, null, 2);
  await fs.promises.writeFile(tmpFile, payload, "utf-8");
  await fs.promises.rename(tmpFile, filePath);
}

/**
 * Reads data from offlineCache.json asynchronously and creates it if missing.
 */
export async function readOfflineCache(overridePath) {
  const filePath = getCacheFilePath(overridePath);
  try {
    const raw = await fs.promises.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return emptyCache();
    }
    return {
      ...emptyCache(),
      ...parsed,
      cities: parsed.cities && typeof parsed.cities === "object" ? parsed.cities : {},
    };
  } catch (err) {
    if (err.code === "ENOENT") {
      const initial = emptyCache();
      try {
        await enqueueWrite(() => atomicWriteJson(filePath, initial));
      } catch {}
      return initial;
    }
    logger.warn({ err: err.message }, "Failed to read offlineCache.json; recovering with empty cache");
    return emptyCache();
  }
}

function pruneCities(cities, ttlMs = DEFAULT_TTL_MS, nowMs = Date.now()) {
  const entries = Object.entries(cities || {}).filter(([, entry]) => {
    if (!entry || typeof entry !== "object") return false;
    const ts = new Date(entry.updatedAt || 0).getTime();
    if (Number.isNaN(ts)) return false;
    return nowMs - ts <= ttlMs;
  });

  entries.sort((a, b) => new Date(b[1].updatedAt).getTime() - new Date(a[1].updatedAt).getTime());
  return Object.fromEntries(entries.slice(0, MAX_CITIES));
}

export async function getCityCache(lat, lon, { ttlMs = DEFAULT_TTL_MS, cacheFile } = {}) {
  const key = makeCityKey(lat, lon);
  if (!key) return null;
  const cache = await readOfflineCache(cacheFile);
  const entry = cache.cities?.[key];
  if (!entry) return null;
  const ts = new Date(entry.updatedAt || 0).getTime();
  if (Number.isNaN(ts) || Date.now() - ts > ttlMs) {
    return null;
  }
  return entry;
}

async function mutateCache(mutator, { ttlMs = DEFAULT_TTL_MS, cacheFile } = {}) {
  const filePath = getCacheFilePath(cacheFile);
  return enqueueWrite(async () => {
    const cache = await readOfflineCache(filePath);
    mutator(cache);
    cache.cities = pruneCities(cache.cities, ttlMs);
    await atomicWriteJson(filePath, cache);
    return cache;
  });
}

export async function saveCachedForecast({ city, latitude, longitude, forecast }, opts = {}) {
  try {
    const nowIso = nextIsoTimestamp();
    const record = {
      city: city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: nowIso,
      current: forecast?.current || {},
      hourly: forecast?.hourly || {},
      daily: forecast?.daily || {},
      timezone: forecast?.timezone || "auto",
    };

    await mutateCache((cache) => {
      cache.lastForecast = record;
      const key = makeCityKey(latitude, longitude);
      if (key) {
        cache.cities[key] = {
          ...(cache.cities[key] || {}),
          city: record.city,
          latitude: record.latitude,
          longitude: record.longitude,
          forecast: record,
          updatedAt: nowIso,
        };
      }
    }, opts);
  } catch (err) {
    logger.error({ err: err.message }, "Failed to write forecast to offlineCache.json");
  }
}

export async function saveCachedAirQuality({ city, latitude, longitude, airQuality }, opts = {}) {
  try {
    const nowIso = nextIsoTimestamp();
    const record = {
      city: city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: nowIso,
      data: airQuality || {},
    };

    await mutateCache((cache) => {
      cache.lastAirQuality = record;
      const key = makeCityKey(latitude, longitude);
      if (key) {
        cache.cities[key] = {
          ...(cache.cities[key] || {}),
          city: record.city,
          latitude: record.latitude,
          longitude: record.longitude,
          airQuality: record,
          updatedAt: nowIso,
        };
      }
    }, opts);
  } catch (err) {
    logger.error({ err: err.message }, "Failed to write air quality to offlineCache.json");
  }
}

export async function saveCachedHistory({ city, latitude, longitude, history }, opts = {}) {
  try {
    const nowIso = nextIsoTimestamp();
    const record = {
      city: city || "Selected City",
      latitude: Number(latitude),
      longitude: Number(longitude),
      fetchedAt: nowIso,
      ...history,
    };

    await mutateCache((cache) => {
      cache.lastHistory = record;
      const key = makeCityKey(latitude, longitude);
      if (key) {
        cache.cities[key] = {
          ...(cache.cities[key] || {}),
          city: record.city,
          latitude: record.latitude,
          longitude: record.longitude,
          history: record,
          updatedAt: nowIso,
        };
      }
    }, opts);
  } catch (err) {
    logger.error({ err: err.message }, "Failed to write history to offlineCache.json");
  }
}

export async function saveCachedIndiaAlerts(indiaAlerts, opts = {}) {
  try {
    await mutateCache((cache) => {
      cache.lastIndiaAlerts = {
        ...indiaAlerts,
        fetchedAt: new Date().toISOString(),
      };
    }, opts);
  } catch (err) {
    logger.error({ err: err.message }, "Failed to write India alerts to offlineCache.json");
  }
}

export async function saveCachedDisasters(snapshot, opts = {}) {
  try {
    await mutateCache((cache) => {
      cache.lastDisasters = {
        nearby: Array.isArray(snapshot?.nearby) ? snapshot.nearby.slice(0, 30) : [],
        worldwide: Array.isArray(snapshot?.worldwide) ? snapshot.worldwide.slice(0, 40) : [],
        indiaAlerts: Array.isArray(snapshot?.indiaAlerts) ? snapshot.indiaAlerts.slice(0, 40) : [],
        flood: snapshot?.flood || { available: false, daily: [] },
        summary: snapshot?.summary || {},
        sources: snapshot?.sources || {},
        disclaimer: snapshot?.disclaimer || "",
        fetchedAt: new Date().toISOString(),
      };
    }, opts);
  } catch (err) {
    logger.error({ err: err.message }, "Failed to write disasters to offlineCache.json");
  }
}

export async function getCacheStatus(overridePath) {
  const cache = await readOfflineCache(overridePath);
  const hasForecast = Boolean(cache.lastForecast && cache.lastForecast.current);
  const hasAirQuality = Boolean(cache.lastAirQuality && cache.lastAirQuality.data);
  const hasHistory = Boolean(cache.lastHistory && cache.lastHistory.monthly);
  const hasIndiaAlerts = Boolean(cache.lastIndiaAlerts && cache.lastIndiaAlerts.regions);
  const lastUpdated = cache.lastForecast?.fetchedAt || cache.lastAirQuality?.fetchedAt || null;

  return {
    hasCache: hasForecast,
    hasAirQuality,
    hasHistory,
    hasIndiaAlerts,
    cachedCitiesCount: Object.keys(cache.cities || {}).length,
    city: cache.lastForecast?.city || cache.lastAirQuality?.city || null,
    latitude: cache.lastForecast?.latitude ?? null,
    longitude: cache.lastForecast?.longitude ?? null,
    lastUpdated,
    forecast: cache.lastForecast || null,
    airQuality: cache.lastAirQuality || null,
    history: cache.lastHistory || null,
  };
}
