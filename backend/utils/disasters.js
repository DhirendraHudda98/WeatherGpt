const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson";
const GDACS_BASE_URL = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH";

export const REGION_BOUNDS = {
  minLat: -12,
  maxLat: 42,
  minLon: 55,
  maxLon: 105,
};

export const RELEVANCE_RADIUS_KM = {
  earthquake: 500,
  tsunami: 2500,
  cyclone: 1500,
  flood: 500,
  volcano: 500,
  drought: 500,
  wildfire: 300,
};

const GDACS_TYPE_MAP = {
  TC: "cyclone",
  FL: "flood",
  VO: "volcano",
  DR: "drought",
  WF: "wildfire",
};

const SEVERITY_COLOR = {
  severe: "red",
  high: "orange",
  moderate: "yellow",
  low: "green",
};

const SEVERITY_RANK = {
  severe: 0,
  high: 1,
  moderate: 2,
  low: 3,
};

const EARTHQUAKE_ACTION =
  "Automated alert (not official): Drop, Cover and Hold On; stay away from windows; expect aftershocks; check for gas leaks and damage; avoid lifts; inspect farm structures, bunds, canals and grain stores.";

const TSUNAMI_ACTION =
  "Automated Tsunami Watch screening — NOT an official warning. Check INCOIS (incois.gov.in) and local authorities. Natural-sign guidance: if on the coast and you feel strong or long shaking, or see the sea suddenly recede, move immediately to high ground or inland without waiting for an official alert, and stay away from beaches, harbours and river mouths.";

const GDACS_ACTIONS = {
  cyclone:
    "Automated alert (not official): Follow IMD bulletins (mausam.imd.gov.in) and state disaster authority instructions; secure produce and livestock; stay away from the sea; evacuate if told.",
  flood:
    "Automated alert (not official): Move livestock, seed and equipment to higher ground; never cross flowing water; monitor local disaster advisories.",
  volcano:
    "Automated alert (not official): Follow official civil defense guidance; stay clear of ashfall zones; protect livestock feed and water sources.",
  drought:
    "Automated alert (not official): Conserve water; switch to drip or night irrigation; mulch soil to reduce evaporation loss.",
  wildfire:
    "Automated alert (not official): Keep clear of smoke and active fire fronts; clear dry brush around farm structures; follow local emergency services.",
};

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function isInRegion(lat, lon) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= REGION_BOUNDS.minLat &&
    lat <= REGION_BOUNDS.maxLat &&
    lon >= REGION_BOUNDS.minLon &&
    lon <= REGION_BOUNDS.maxLon
  );
}

export function isInsideTsunamiZone(lat, lon) {
  const inAndamanSumatra = lat >= -6 && lat <= 20 && lon >= 90 && lon <= 102;
  const inMakran = lat >= 23 && lat <= 27 && lon >= 56 && lon <= 68;
  return inAndamanSumatra || inMakran;
}

export function classifyEarthquakeSeverity(mag, ageHours) {
  if (!Number.isFinite(mag)) return "low";
  if (ageHours > 48) return "low";
  if (mag >= 7) return "severe";
  if (mag >= 6) return "high";
  if (mag >= 5) return "moderate";
  return "low";
}

export function normalizeUsgsEvents(geojson, nowMs = Date.now()) {
  if (!geojson || !Array.isArray(geojson.features)) return [];
  const events = [];

  for (const feat of geojson.features) {
    try {
      const props = feat?.properties || {};
      const coords = feat?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;

      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      const depthKm = coords.length >= 3 && Number.isFinite(Number(coords[2])) ? Number(coords[2]) : null;
      const mag = Number(props.mag);
      const timeMs = Number(props.time);

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mag) || !Number.isFinite(timeMs)) {
        continue;
      }
      if (!isInRegion(lat, lon)) continue;

      const ageHours = Math.max(0, Math.round(((nowMs - timeMs) / 3600000) * 10) / 10);
      const severity = classifyEarthquakeSeverity(mag, ageHours);
      const place = typeof props.place === "string" && props.place.trim() ? props.place.trim() : `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
      const id = String(feat.id || `usgs-${timeMs}-${lat.toFixed(2)}`);
      const isoTime = new Date(timeMs).toISOString();
      const url = typeof props.url === "string" ? props.url : "https://earthquake.usgs.gov/";

      events.push({
        id,
        type: "earthquake",
        severity,
        color: SEVERITY_COLOR[severity],
        title: `M${mag.toFixed(1)} Earthquake — ${place}`,
        message: `Magnitude ${mag.toFixed(1)} earthquake${depthKm !== null ? ` at ${depthKm.toFixed(1)} km depth` : ""} near ${place}.`,
        action: EARTHQUAKE_ACTION,
        magnitude: mag,
        depthKm,
        latitude: lat,
        longitude: lon,
        place,
        time: isoTime,
        ageHours,
        source: "USGS",
        url,
      });

      // Tsunami Watch (screening) — only within 48h, shallow <= 100 km
      const zoneTrigger = mag >= 6.5 && depthKm !== null && depthKm <= 100 && isInsideTsunamiZone(lat, lon);
      const flagTrigger = mag >= 7 && depthKm !== null && depthKm <= 100 && Number(props.tsunami) === 1;
      if (ageHours <= 48 && (zoneTrigger || flagTrigger)) {
        const tSeverity = zoneTrigger && mag >= 7.5 ? "severe" : "high";
        events.push({
          id: `${id}-tsunami-screening`,
          type: "tsunami",
          severity: tSeverity,
          color: SEVERITY_COLOR[tSeverity],
          title: `Tsunami Watch (screening) — M${mag.toFixed(1)} near ${place}`,
          message: `Tsunami Watch (screening): A tsunami is possible following the shallow M${mag.toFixed(1)} earthquake near ${place}, but is NOT confirmed.`,
          action: TSUNAMI_ACTION,
          magnitude: mag,
          depthKm,
          latitude: lat,
          longitude: lon,
          place,
          time: isoTime,
          ageHours,
          source: "USGS Screening",
          url: "https://incois.gov.in/",
        });
      }
    } catch {
      // Tolerate malformed single feature
    }
  }

  return events;
}

export function normalizeGdacsEvents(geojson, nowMs = Date.now()) {
  if (!geojson || !Array.isArray(geojson.features)) return [];
  const events = [];

  for (const feat of geojson.features) {
    try {
      const props = feat?.properties || {};
      const eventTypeCode = String(props.eventtype || "").toUpperCase();
      if (eventTypeCode === "EQ") continue; // Avoid duplicates with USGS
      const type = GDACS_TYPE_MAP[eventTypeCode];
      if (!type) continue;

      const geom = feat?.geometry;
      if (!geom || geom.type !== "Point" || !Array.isArray(geom.coordinates) || geom.coordinates.length < 2) {
        continue;
      }

      const lon = Number(geom.coordinates[0]);
      const lat = Number(geom.coordinates[1]);
      if (!isInRegion(lat, lon)) continue;

      const rawLevel = String(props.alertlevel || "green").toLowerCase();
      const severity = rawLevel === "red" ? "severe" : rawLevel === "orange" ? "high" : "low";
      const fromDateMs = props.fromdate ? new Date(props.fromdate).getTime() : nowMs;
      const validTimeMs = Number.isNaN(fromDateMs) ? nowMs : fromDateMs;
      const ageHours = Math.max(0, Math.round(((nowMs - validTimeMs) / 3600000) * 10) / 10);

      const name = typeof props.name === "string" && props.name.trim() ? props.name.trim() : `${type.toUpperCase()} Event`;
      const country = typeof props.country === "string" && props.country.trim() ? props.country.trim() : "Indian Ocean / Region";
      const sevText = props.severitydata?.severitytext ? String(props.severitydata.severitytext) : "";
      const url = props.url?.report || "https://www.gdacs.org/";
      const id = `gdacs-${eventTypeCode}-${props.eventid || validTimeMs}`;

      events.push({
        id,
        type,
        severity,
        color: SEVERITY_COLOR[severity],
        title: `${type.charAt(0).toUpperCase() + type.slice(1)} Alert — ${name}`,
        message: `${name} (${country})${sevText ? `: ${sevText}` : ""}.`,
        action: GDACS_ACTIONS[type],
        latitude: lat,
        longitude: lon,
        place: country,
        time: new Date(validTimeMs).toISOString(),
        ageHours,
        source: "GDACS",
        url,
      });
    } catch {
      // Tolerate malformed single feature
    }
  }

  return events;
}

export function filterNearbyAlerts(events, lat, lon) {
  if (!Array.isArray(events) || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];

  const nearby = [];
  for (const ev of events) {
    if (ev.severity === "low") continue; // Informational events are never alerts
    const maxRadius = RELEVANCE_RADIUS_KM[ev.type] ?? 500;
    const distanceKm = haversineKm(lat, lon, ev.latitude, ev.longitude);
    if (distanceKm > maxRadius) continue;

    let bumpedSeverity = ev.severity;
    if (ev.type === "earthquake" && ev.ageHours <= 48 && Number.isFinite(ev.magnitude)) {
      if (ev.magnitude >= 6 && distanceKm <= 300) {
        bumpedSeverity = "severe";
      } else if (ev.magnitude >= 5 && distanceKm <= 100 && SEVERITY_RANK[bumpedSeverity] > SEVERITY_RANK.high) {
        bumpedSeverity = "high";
      }
    }

    nearby.push({
      ...ev,
      severity: bumpedSeverity,
      color: SEVERITY_COLOR[bumpedSeverity],
      distanceKm,
    });
  }

  nearby.sort((a, b) => {
    const sevDiff = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
    return sevDiff !== 0 ? sevDiff : (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
  });

  return nearby;
}

export function summarizeDisasters(events) {
  const byType = {
    earthquake: 0,
    tsunami: 0,
    cyclone: 0,
    flood: 0,
    volcano: 0,
    drought: 0,
    wildfire: 0,
  };
  const bySeverity = { severe: 0, high: 0, moderate: 0, low: 0 };

  for (const ev of events || []) {
    if (byType[ev.type] !== undefined) byType[ev.type] += 1;
    if (bySeverity[ev.severity] !== undefined) bySeverity[ev.severity] += 1;
  }

  return {
    total: (events || []).length,
    byType,
    bySeverity,
  };
}

export function disasterContextForPrompt(events, lat, lon) {
  if (
    !Array.isArray(events) ||
    lat === null ||
    lat === undefined ||
    lon === null ||
    lon === undefined ||
    !Number.isFinite(Number(lat)) ||
    !Number.isFinite(Number(lon))
  ) {
    return "data not available";
  }
  const nearby = filterNearbyAlerts(events, Number(lat), Number(lon));
  if (nearby.length === 0) {
    return "No significant earthquake, tsunami, or disaster events detected near this location.";
  }
  return nearby
    .slice(0, 5)
    .map((e) => `[${e.severity.toUpperCase()} ${e.type}] ${e.title} (${e.distanceKm} km away, ${e.ageHours}h ago, source: ${e.source})`)
    .join("\n");
}

// In-memory TTL cache (5 minutes)
const MEMORY_TTL_MS = 5 * 60 * 1000;
let memorySnapshot = null;
let memoryFetchedAt = 0;

export function clearDisasterMemoryCache() {
  memorySnapshot = null;
  memoryFetchedAt = 0;
}

async function fetchJsonWithTimeout(url, fetchFn, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function getDisasterSnapshot({ fetchFn = fetch, nowMs = Date.now(), bypassCache = false } = {}) {
  if (!bypassCache && memorySnapshot && nowMs - memoryFetchedAt < MEMORY_TTL_MS) {
    return memorySnapshot;
  }

  const end = new Date(nowMs);
  const start = new Date(nowMs - 14 * 24 * 60 * 60 * 1000);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const gdacsUrl = `${GDACS_BASE_URL}?eventlist=TC;FL;VO;DR;WF&alertlevel=green;orange;red&fromdate=${fmt(start)}&todate=${fmt(end)}`;

  const [usgsSettled, gdacsSettled] = await Promise.allSettled([
    fetchJsonWithTimeout(USGS_URL, fetchFn, 8000),
    fetchJsonWithTimeout(gdacsUrl, fetchFn, 8000),
  ]);

  const sources = {
    usgs: usgsSettled.status === "fulfilled" ? { ok: true } : { ok: false, error: usgsSettled.reason?.message || "USGS failed" },
    gdacs: gdacsSettled.status === "fulfilled" ? { ok: true } : { ok: false, error: gdacsSettled.reason?.message || "GDACS failed" },
  };

  if (!sources.usgs.ok && !sources.gdacs.ok) {
    throw new Error(`Both disaster feeds failed (USGS: ${sources.usgs.error}; GDACS: ${sources.gdacs.error})`);
  }

  const usgsEvents = sources.usgs.ok ? normalizeUsgsEvents(usgsSettled.value, nowMs) : [];
  const gdacsEvents = sources.gdacs.ok ? normalizeGdacsEvents(gdacsSettled.value, nowMs) : [];
  const events = [...usgsEvents, ...gdacsEvents].sort(
    (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
  );

  const snapshot = {
    events,
    summary: summarizeDisasters(events),
    sources,
    fetchedAt: new Date(nowMs).toISOString(),
  };

  memorySnapshot = snapshot;
  memoryFetchedAt = nowMs;
  return snapshot;
}
