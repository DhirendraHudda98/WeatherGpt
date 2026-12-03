import { logger } from "./logger.js";

const EARTH_RADIUS_KM = 6371;
const USGS_ALL_DAY_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
const NDMA_SACHET_URL =
  "https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails";
const OPEN_METEO_FLOOD_BASE = "https://flood-api.open-meteo.com/v1/flood";

export const DISASTER_DISCLAIMER =
  "Automated awareness from USGS, NDMA SACHET, and Open-Meteo Flood API — NOT an official warning. For emergencies, follow official NDMA, IMD, INCOIS, and local disaster management instructions (Dial 112 in India).";

const SNAPSHOT_TTL_MS = 5 * 60 * 1000;
const DEFAULT_RADIUS_KM = 300;
const SEVERITY_WEIGHT = { severe: 4, high: 3, moderate: 2, low: 1 };

const STATE_NEIGHBORS = {
  punjab: ["himachal pradesh", "haryana", "rajasthan", "jammu and kashmir", "chandigarh", "ladakh"],
  haryana: ["punjab", "himachal pradesh", "uttarakhand", "uttar pradesh", "delhi", "rajasthan", "chandigarh"],
  delhi: ["haryana", "uttar pradesh", "rajasthan"],
  "uttar pradesh": ["uttarakhand", "himachal pradesh", "haryana", "delhi", "rajasthan", "madhya pradesh", "chhattisgarh", "jharkhand", "bihar"],
  maharashtra: ["gujarat", "madhya pradesh", "chhattisgarh", "telangana", "karnataka", "goa"],
  gujarat: ["rajasthan", "madhya pradesh", "maharashtra"],
  rajasthan: ["punjab", "haryana", "uttar pradesh", "madhya pradesh", "gujarat"],
  "tamil nadu": ["kerala", "karnataka", "andhra pradesh", "puducherry"],
  kerala: ["karnataka", "tamil nadu"],
  karnataka: ["maharashtra", "goa", "kerala", "tamil nadu", "andhra pradesh", "telangana"],
  "andhra pradesh": ["odisha", "chhattisgarh", "telangana", "karnataka", "tamil nadu"],
  telangana: ["maharashtra", "chhattisgarh", "andhra pradesh", "karnataka"],
  odisha: ["west bengal", "jharkhand", "chhattisgarh", "andhra pradesh"],
  "west bengal": ["sikkim", "assam", "bihar", "jharkhand", "odisha"],
  bihar: ["uttar pradesh", "jharkhand", "west bengal"],
  jharkhand: ["bihar", "uttar pradesh", "chhattisgarh", "odisha", "west bengal"],
  "madhya pradesh": ["uttar pradesh", "chhattisgarh", "maharashtra", "gujarat", "rajasthan"],
  chhattisgarh: ["uttar pradesh", "jharkhand", "odisha", "andhra pradesh", "telangana", "maharashtra", "madhya pradesh"],
  assam: ["arunachal pradesh", "nagaland", "manipur", "mizoram", "tripura", "meghalaya", "west bengal"],
  "himachal pradesh": ["jammu and kashmir", "ladakh", "punjab", "haryana", "uttarakhand"],
  uttarakhand: ["himachal pradesh", "haryana", "uttar pradesh"],
};

// Approximate coastal bounding check for India (peninsular coast + islands)
export function isCoastalLocation(lat, lon) {
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return false;
  // Andaman & Nicobar / Lakshadweep islands
  if ((la >= 6 && la <= 14 && lo >= 91 && lo <= 95) || (la >= 8 && la <= 13 && lo >= 71 && lo <= 75)) {
    return true;
  }
  // Peninsular India below 23.5N near Arabian Sea or Bay of Bengal
  if (la <= 23.5 && la >= 7.5 && (lo <= 74.5 || lo >= 79.5)) {
    return true;
  }
  return false;
}

export function normalizeHazardType(rawTitle, rawType) {
  const s = `${rawTitle || ""} ${rawType || ""}`.toLowerCase();
  if (s.includes("tsunami")) return "tsunami";
  if (s.includes("earthquake") || s.includes("seismic")) return "earthquake";
  if (s.includes("flood") || s.includes("inundation") || s.includes("river")) return "flood";
  if (s.includes("fire") || s.includes("wildfire") || s.includes("forest")) return "fire";
  if (s.includes("avalanche") || s.includes("landslide")) return "avalanche";
  if (s.includes("cyclone") || s.includes("storm") || s.includes("gale")) return "cyclone";
  if (s.includes("heat") || s.includes("hot")) return "heat";
  if (s.includes("rain") || s.includes("thunder") || s.includes("lightning")) return "rain";
  return "other";
}

export function computeRelevanceScore(severity, distanceKm) {
  const weight = SEVERITY_WEIGHT[severity] || 1;
  const dist = Number.isFinite(distanceKm) ? Math.max(1, distanceKm) : 2000;
  return Number(((weight * 1000) / (dist + 50)).toFixed(3));
}
const globalFeedCache = {
  ts: 0,
  data: null,
  inFlight: null,
};
const floodCache = new Map();
const floodInFlight = new Map();

export function clearDisasterMemoryCache() {
  globalFeedCache.ts = 0;
  globalFeedCache.data = null;
  globalFeedCache.inFlight = null;
  floodCache.clear();
  floodInFlight.clear();
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Classify earthquake severity relative to user distance (km).
 */
export function classifyEarthquakeAlert(magnitude, distanceKm, tsunami = 0) {
  const mag = Number(magnitude);
  const dist = Number(distanceKm);

  if (Number(tsunami) === 1) {
    return {
      severity: "severe",
      type: "tsunami",
      advice:
        "A tsunami flag has been associated with this earthquake. Coastal areas should follow official INCOIS/authority tsunami warnings and move to higher ground if instructed.",
    };
  }
  if (Number.isFinite(mag) && Number.isFinite(dist)) {
    if (mag >= 6.5 && dist < 300) {
      return {
        severity: "severe",
        type: "earthquake",
        advice:
          "Strong earthquake detected near your area. Drop, Cover, Hold On; move away from glass, heavy objects, and unstable structures, and follow official evacuation instructions.",
      };
    }
    if (mag >= 5.5 && dist < 500) {
      return {
        severity: "high",
        type: "earthquake",
        advice:
          "Moderate-to-strong earthquake detected nearby. Stay alert for aftershocks and avoid damaged buildings or grain stores.",
      };
    }
    if (mag >= 4.5 && dist < 800) {
      return {
        severity: "moderate",
        type: "earthquake",
        advice:
          "Earthquake reported in your region. Be prepared for aftershocks and check irrigation bunds or structures.",
      };
    }
  }
  return {
    severity: "low",
    type: "earthquake",
    advice: "Distant seismic event recorded globally. Monitor official channels if in a coastal zone.",
  };
}

/**
 * Defensive parser for USGS GeoJSON feed. Never throws on malformed input.
 */
export function normalizeUsgsEvents(geojson) {
  try {
    const features = Array.isArray(geojson?.features) ? geojson.features : [];
    const now = Date.now();
    const out = [];

    for (const f of features) {
      const props = f?.properties;
      const coords = f?.geometry?.coordinates;
      if (!props || !Array.isArray(coords) || coords.length < 2) continue;

      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      const depthKm = coords[2] != null ? Number(coords[2]) : null;
      const mag = props.mag != null ? Number(props.mag) : null;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mag)) continue;
      if (mag < 4.5 && Number(props.tsunami) !== 1) continue;

      const timeMs = Number(props.time) || now;
      const ageHours = Math.max(0, (now - timeMs) / 3600000);
      const tsunamiFlag = Number(props.tsunami) === 1 ? 1 : 0;

      out.push({
        id: `usgs-${f.id || `${lat}-${lon}-${timeMs}`}`,
        source: "USGS",
        type: tsunamiFlag ? "tsunami" : "earthquake",
        magnitude: Number(mag.toFixed(1)),
        place: String(props.place || "Unknown location"),
        time: new Date(timeMs).toISOString(),
        ageHours: Number(ageHours.toFixed(1)),
        tsunami: tsunamiFlag,
        usgsAlert: props.alert ? String(props.alert) : null,
        latitude: lat,
        longitude: lon,
        depthKm: Number.isFinite(depthKm) ? Number(depthKm.toFixed(1)) : null,
        url: typeof props.url === "string" ? props.url : "https://earthquake.usgs.gov/",
      });
    }

    return out.sort((a, b) => new Date(b.time) - new Date(a.time));
  } catch {
    return [];
  }
}

function mapNdmaSeverity(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.includes("extreme") || s.includes("red") || s.includes("severe")) return "severe";
  if (s.includes("severe") || s.includes("orange") || s.includes("high")) return "high";
  if (s.includes("moderate") || s.includes("yellow")) return "moderate";
  return "moderate";
}

function extractNdmaCoords(item) {
  const lat = Number(item?.latitude ?? item?.lat ?? item?.centroid_lat);
  const lon = Number(item?.longitude ?? item?.lon ?? item?.lng ?? item?.centroid_lon);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return { latitude: lat, longitude: lon };
  }
  // Try parsing polygon/circle string like "28.61,77.23 ..."
  const areaStr = String(item?.polygon || item?.area_desc_coords || item?.coordinates || "");
  const match = areaStr.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (match) {
    const pLat = Number(match[1]);
    const pLon = Number(match[2]);
    if (Number.isFinite(pLat) && Number.isFinite(pLon) && Math.abs(pLat) <= 90 && Math.abs(pLon) <= 180) {
      return { latitude: pLat, longitude: pLon };
    }
  }
  return { latitude: null, longitude: null };
}

/**
 * Defensive parser for NDMA SACHET FetchAllAlertDetails JSON. Never throws.
 */
export function normalizeNdmaAlerts(payload) {
  try {
    const rawList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.alerts)
      ? payload.alerts
      : Array.isArray(payload?.data)
      ? payload.data
      : [];

    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== "object") continue;

      const title =
        item.disaster_type ||
        item.event ||
        item.headline ||
        item.alert_type ||
        "India Official Alert";
      const area =
        item.area_description ||
        item.areaDesc ||
        item.district ||
        item.state ||
        "India";
      const description =
        item.warning_message ||
        item.description ||
        item.instruction ||
        `${title} advisory for ${area}.`;
      const severity = mapNdmaSeverity(item.severity || item.severity_color || item.color);
      const { latitude, longitude } = extractNdmaCoords(item);
      const sentTime =
        item.effective_start_time ||
        item.sent ||
        item.created_at ||
        new Date().toISOString();

      const districts = String(area)
        .split(/[,;|]+/)
        .map((d) => d.trim())
        .filter(Boolean);

      out.push({
        id: `ndma-${item.identifier || item.id || i}`,
        source: "NDMA SACHET",
        type: "india-official",
        hazardType: normalizeHazardType(title, "india-official"),
        severity,
        title: String(title),
        area: String(area),
        districts,
        message: String(description),
        advice: "Follow official NDMA, IMD, and local district administration instructions.",
        latitude,
        longitude,
        time: sentTime,
        url: "https://sachet.ndma.gov.in/",
      });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Defensive parser for Open-Meteo Flood API response. Never throws.
 */
export function normalizeFloodForecast(data) {
  try {
    const times = Array.isArray(data?.daily?.time) ? data.daily.time : [];
    const discharges = Array.isArray(data?.daily?.river_discharge)
      ? data.daily.river_discharge
      : [];
    const valid = discharges.map(Number).filter((n) => Number.isFinite(n));
    if (times.length === 0 || valid.length === 0) {
      return {
        available: false,
        todayDischarge: null,
        maxDischarge: null,
        severity: "low",
        summary: "No river discharge station data at these exact coordinates.",
        daily: [],
      };
    }

    const todayDischarge = Number.isFinite(Number(discharges[0]))
      ? Number(Number(discharges[0]).toFixed(2))
      : null;
    const maxDischarge = Number(Math.max(...valid).toFixed(2));
    const avgDischarge = valid.reduce((a, b) => a + b, 0) / valid.length;

    let severity = "low";
    let summary = `Normal river flow (${maxDischarge} m³/s peak over 7 days).`;
    if (maxDischarge >= 2000 || (avgDischarge > 50 && maxDischarge > avgDischarge * 2.5)) {
      severity = "high";
      summary = `Elevated river discharge (${maxDischarge} m³/s peak). Monitor low-lying fields and drainage channels.`;
    } else if (maxDischarge >= 500) {
      severity = "moderate";
      summary = `Moderate river discharge (${maxDischarge} m³/s peak). Keep riverbank fields under watch.`;
    }

    const daily = times.map((t, idx) => ({
      date: t,
      discharge: discharges[idx] != null ? Number(Number(discharges[idx]).toFixed(2)) : null,
    }));

    return {
      available: true,
      todayDischarge,
      maxDischarge,
      severity,
      summary,
      daily,
      url: "https://open-meteo.com/en/docs/flood-api",
    };
  } catch {
    return {
      available: false,
      todayDischarge: null,
      maxDischarge: null,
      severity: "low",
      summary: "Flood forecast unavailable.",
      daily: [],
    };
  }
}

async function fetchJsonWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getGlobalFeeds() {
  if (globalFeedCache.data && Date.now() - globalFeedCache.ts < SNAPSHOT_TTL_MS) {
    return globalFeedCache.data;
  }
  if (globalFeedCache.inFlight) {
    return globalFeedCache.inFlight;
  }

  globalFeedCache.inFlight = (async () => {
    const [usgsRes, ndmaRes] = await Promise.allSettled([
      fetchJsonWithTimeout(USGS_ALL_DAY_URL, 5000),
      fetchJsonWithTimeout(NDMA_SACHET_URL, 5000),
    ]);

    const earthquakes =
      usgsRes.status === "fulfilled" ? normalizeUsgsEvents(usgsRes.value) : [];
    const indiaAlerts =
      ndmaRes.status === "fulfilled" ? normalizeNdmaAlerts(ndmaRes.value) : [];

    const data = {
      earthquakes,
      indiaAlerts,
      sources: {
        usgs: {
          ok: usgsRes.status === "fulfilled",
          error: usgsRes.status === "rejected" ? usgsRes.reason?.message : null,
        },
        ndma: {
          ok: ndmaRes.status === "fulfilled",
          error: ndmaRes.status === "rejected" ? ndmaRes.reason?.message : null,
        },
      },
    };

    if (usgsRes.status === "fulfilled" || ndmaRes.status === "fulfilled") {
      globalFeedCache.ts = Date.now();
      globalFeedCache.data = data;
    }
    return data;
  })().finally(() => {
    globalFeedCache.inFlight = null;
  });

  return globalFeedCache.inFlight;
}

async function getFloodForCoords(lat, lon) {
  const key = `${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}`;
  const cached = floodCache.get(key);
  if (cached && Date.now() - cached.ts < SNAPSHOT_TTL_MS) {
    return { flood: cached.data, ok: true };
  }
  if (floodInFlight.has(key)) {
    return floodInFlight.get(key);
  }

  const p = (async () => {
    try {
      const url = `${OPEN_METEO_FLOOD_BASE}?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lon)}&daily=river_discharge&forecast_days=7`;
      const raw = await fetchJsonWithTimeout(url, 5000);
      const flood = normalizeFloodForecast(raw);
      floodCache.set(key, { ts: Date.now(), data: flood });
      return { flood, ok: true };
    } catch (err) {
      logger.warn({ err: err.message }, "Open-Meteo Flood API failed");
      return { flood: normalizeFloodForecast(null), ok: false, error: err.message };
    }
  })().finally(() => {
    floodInFlight.delete(key);
  });

  floodInFlight.set(key, p);
  return p;
}

/**
 * Build complete location-aware disaster snapshot.
 */
export async function getDisasterSnapshot(lat, lon, options = {}) {
  const radiusKm = Number.isFinite(Number(options.radiusKm))
    ? Math.min(Math.max(Number(options.radiusKm), 50), 1500)
    : DEFAULT_RADIUS_KM;
  const userState = String(options.state || "").trim().toLowerCase();
  const userCity = String(options.city || "").trim().toLowerCase();
  const coastal = isCoastalLocation(lat, lon);
  const allowedStates = userState
    ? new Set([userState, ...(STATE_NEIGHBORS[userState] || [])])
    : null;

  const [feeds, floodResult] = await Promise.all([
    getGlobalFeeds(),
    getFloodForCoords(lat, lon),
  ]);

  const enrichedQuakes = feeds.earthquakes.map((q) => {
    const distanceKm = Math.round(haversineKm(lat, lon, q.latitude, q.longitude));
    const cls = classifyEarthquakeAlert(q.magnitude, distanceKm, q.tsunami);
    const effectiveType = !coastal && cls.type === "tsunami" && distanceKm > radiusKm ? "earthquake" : cls.type;
    const effectiveSeverity =
      !coastal && cls.type === "tsunami" && distanceKm > radiusKm ? "low" : cls.severity;
    const affectsUserArea = distanceKm <= radiusKm;
    return {
      ...q,
      distanceKm,
      severity: effectiveSeverity,
      type: effectiveType,
      hazardType: effectiveType,
      affectsUserArea,
      relevanceScore: computeRelevanceScore(effectiveSeverity, distanceKm),
      title:
        effectiveType === "tsunami"
          ? `Tsunami Flag — M${q.magnitude} ${q.place}`
          : `M${q.magnitude} Earthquake — ${q.place}`,
      advice: cls.advice,
    };
  });

  const enrichedNdma = feeds.indiaAlerts.map((a) => {
    const distanceKm =
      a.latitude != null && a.longitude != null
        ? Math.round(haversineKm(lat, lon, a.latitude, a.longitude))
        : null;
    const areaLower = `${a.area || ""} ${a.title || ""}`.toLowerCase();
    const matchesCity = Boolean(userCity && areaLower.includes(userCity));
    const matchesState = Boolean(userState && areaLower.includes(userState));
    const matchesNeighbor = Boolean(
      allowedStates && [...allowedStates].some((st) => areaLower.includes(st))
    );
    const affectsUserArea =
      matchesCity || matchesState || (distanceKm != null && distanceKm <= radiusKm);

    return {
      ...a,
      distanceKm,
      affectsUserArea,
      matchesNeighbor,
      relevanceScore: computeRelevanceScore(
        a.severity,
        distanceKm != null ? distanceKm : affectsUserArea ? 50 : matchesNeighbor ? 250 : 1500
      ),
    };
  });

  const nearbyQuakes = enrichedQuakes.filter(
    (q) => q.distanceKm <= radiusKm || (coastal && q.tsunami === 1 && q.distanceKm <= 1500)
  );
  const nearbyNdma = enrichedNdma.filter(
    (a) => a.affectsUserArea || a.matchesNeighbor || (a.distanceKm != null && a.distanceKm <= radiusKm)
  );

  const nearby = [...nearbyQuakes, ...nearbyNdma]
    .sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
      return new Date(b.time) - new Date(a.time);
    })
    .slice(0, 30);

  return {
    nearby,
    worldwide: enrichedQuakes.slice(0, 40),
    indiaAlerts: enrichedNdma
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 40),
    flood: floodResult.flood,
    radiusKm,
    coastal,
    summary: {
      nearbyCount: nearby.length,
      worldwideQuakes: enrichedQuakes.length,
      indiaOfficialCount: enrichedNdma.length,
      tsunamiFlags: enrichedQuakes.filter((q) => q.tsunami === 1).length,
    },
    sources: {
      ...feeds.sources,
      flood: { ok: floodResult.ok, error: floodResult.error || null },
    },
    disclaimer: DISASTER_DISCLAIMER,
  };
}

/**
 * Concise summary string for POST /api/ask AI prompt.
 */
export function disasterContextForPrompt(cachedDisasters, lat, lon) {
  if (!cachedDisasters) {
    return "No recent nearby earthquake, tsunami, or NDMA SACHET disaster alerts cached.";
  }
  const lines = [];
  const quakes = Array.isArray(cachedDisasters.worldwide)
    ? cachedDisasters.worldwide
    : [];
  for (const q of quakes) {
    if (q.latitude == null || q.longitude == null || lat == null || lon == null) continue;
    const dist = Math.round(haversineKm(lat, lon, q.latitude, q.longitude));
    if (dist <= 800 || q.tsunami === 1) {
      lines.push(
        `- [USGS ${q.type.toUpperCase()}] M${q.magnitude} ${q.place} (${dist} km away, depth ${q.depthKm ?? "N/A"} km, tsunami=${q.tsunami})`
      );
    }
    if (lines.length >= 4) break;
  }

  const india = Array.isArray(cachedDisasters.indiaAlerts)
    ? cachedDisasters.indiaAlerts.slice(0, 3)
    : [];
  for (const a of india) {
    lines.push(`- [NDMA SACHET ${a.severity.toUpperCase()}] ${a.title} (${a.area})`);
  }

  if (cachedDisasters.flood?.available) {
    lines.push(`- [Open-Meteo Flood] ${cachedDisasters.flood.summary}`);
  }

  return lines.length > 0
    ? lines.join("\n")
    : "No significant nearby earthquakes, tsunami flags, or NDMA SACHET alerts.";
}
