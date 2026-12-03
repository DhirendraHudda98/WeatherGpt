/**
 * Configurable rule-based Agro Advisory & One-Line Summary Engine.
 * Thresholds can be tuned in AGRO_THRESHOLDS without touching UI code.
 */
export const AGRO_THRESHOLDS = {
  SPRAY_MAX_WIND_KMH: 10,
  SPRAY_MAX_RAIN_PROB: 25,
  SPRAY_MAX_TEMP_C: 35,
  IRRIGATION_RAIN_SKIP_MM: 5,
  IRRIGATION_HIGH_ET0_MM: 5,
  HARVEST_DRY_RAIN_MAX_MM: 2,
};

export const CROPS = [
  { id: "wheat", label: "Wheat (गेहूँ)", emoji: "🌾" },
  { id: "rice", label: "Rice / Paddy (धान)", emoji: "🍚" },
  { id: "cotton", label: "Cotton (कपास)", emoji: "☁️" },
  { id: "groundnut", label: "Groundnut (मूंगफली)", emoji: "🥜" },
  { id: "mustard", label: "Mustard (सरसों)", emoji: "🌼" },
  { id: "potato", label: "Potato (आलू)", emoji: "🥔" },
];

/**
 * Finds the best 3-hour spray window in the next 48 hours
 * based on wind < 10 km/h, rain == 0, rain probability < 25%, temp < 35°C.
 */
export function findBestSprayWindow(hourly) {
  if (!hourly?.time || hourly.time.length === 0) {
    return { found: false, label: "Forecast unavailable", reason: "No hourly data" };
  }

  const limit = Math.min(48, hourly.time.length);
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let i = 0; i < limit; i++) {
    const hourNum = parseInt(hourly.time[i]?.slice(11, 13) || "12", 10);
    const isDaylight = hourNum >= 5 && hourNum <= 18;
    const wind = hourly.wind_speed_10m?.[i] ?? 20;
    const rain = hourly.precipitation?.[i] ?? 0;
    const rainProb = hourly.precipitation_probability?.[i] ?? 0;
    const temp = hourly.temperature_2m?.[i] ?? 25;

    const ok =
      isDaylight &&
      wind < AGRO_THRESHOLDS.SPRAY_MAX_WIND_KMH &&
      rain === 0 &&
      rainProb < AGRO_THRESHOLDS.SPRAY_MAX_RAIN_PROB &&
      temp < AGRO_THRESHOLDS.SPRAY_MAX_TEMP_C;

    if (ok) {
      if (curStart === -1) curStart = i;
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  if (bestStart === -1 || bestLen < 1) {
    return {
      found: false,
      label: "Avoid spraying next 48h",
      reason: "Windy or rain risk across daylight hours",
    };
  }

  const startTime = hourly.time[bestStart];
  const endIdx = Math.min(bestStart + Math.min(bestLen, 3), limit - 1);
  const endTime = hourly.time[endIdx];
  const dayTag = bestStart < 24 ? "Today" : "Tomorrow";
  const fmtH = (iso) => {
    const h = parseInt(iso.slice(11, 13), 10);
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12} ${suffix}`;
  };

  return {
    found: true,
    label: `Best time: ${dayTag} ${fmtH(startTime)}–${fmtH(endTime)}`,
    reason: `Calm wind (<${AGRO_THRESHOLDS.SPRAY_MAX_WIND_KMH} km/h) & dry sky`,
  };
}

/**
 * Generates deterministic agro advisory for a selected crop
 */
export function computeAgroAdvisory({ forecast, cropId = "wheat" }) {
  const daily = forecast?.daily || {};
  const hourly = forecast?.hourly || {};

  const rainNext3d = (daily.precipitation_sum || []).slice(0, 3).reduce((a, b) => a + (b || 0), 0);
  const et0Today = daily.et0_fao_evapotranspiration?.[0] ?? 3.5;
  const minTempToday = daily.temperature_2m_min?.[0] ?? 15;
  const maxTempToday = daily.temperature_2m_max?.[0] ?? 28;
  const soilTemp = hourly.soil_temperature_6cm?.[0] ?? null;
  const soilMoisture = hourly.soil_moisture_0_to_7cm?.[0] ?? null;

  const sprayWindow = findBestSprayWindow(hourly);

  let irrigation = "Normal irrigation schedule. Soil evaporation is moderate.";
  if (rainNext3d >= AGRO_THRESHOLDS.IRRIGATION_RAIN_SKIP_MM) {
    irrigation = `Skip irrigation: ${rainNext3d.toFixed(1)} mm rain expected in next 3 days.`;
  } else if (et0Today >= AGRO_THRESHOLDS.IRRIGATION_HIGH_ET0_MM) {
    irrigation = `High evaporation (${et0Today.toFixed(1)} mm/day). Irrigate early morning or evening.`;
  }

  let harvest =
    rainNext3d <= AGRO_THRESHOLDS.HARVEST_DRY_RAIN_MAX_MM
      ? "Dry for the next 3 days — good for harvesting & threshing."
      : `Rain expected (${rainNext3d.toFixed(1)} mm in 3 days) — protect harvested produce.`;

  // Crop-specific note
  const cropNotes = {
    wheat:
      minTempToday <= 5
        ? "Cold spell suits wheat tillering; avoid waterlogging."
        : rainNext3d > 5
        ? "Delay wheat harvesting until dry spell returns."
        : "Ideal dry weather for wheat grain filling or harvesting.",
    rice:
      rainNext3d < 2 && et0Today > 4.5
        ? "Maintain shallow standing water (2–5 cm) in paddy fields."
        : "Good moisture conditions for paddy growth.",
    cotton:
      rainNext3d > 5
        ? "Pick open cotton bolls before rain to prevent lint staining."
        : "Dry skies favor cotton boll opening and clean picking.",
    groundnut:
      soilMoisture !== null && soilMoisture > 0.35
        ? "Soil is wet — ensure ridge drainage to prevent pod rot."
        : "Good topsoil condition for groundnut pegging/digging.",
    mustard:
      minTempToday <= 4
        ? "Frost risk! Apply light evening irrigation to protect mustard pods."
        : "Monitor for aphids in dry weather; spray during calm morning hours.",
    potato:
      minTempToday <= 4
        ? "Frost alert for potato foliage — irrigate lightly in the evening."
        : rainNext3d > 10
        ? "Check furrow drainage to avoid potato tuber rot."
        : "Favorable weather for tuber bulking and clean digging.",
  };

  return {
    cropId,
    sprayWindow,
    irrigation,
    harvest,
    cropNote: cropNotes[cropId] || cropNotes.wheat,
    soilTemp: soilTemp !== null ? Number(soilTemp.toFixed(1)) : null,
    soilMoisturePct: soilMoisture !== null ? Math.round(soilMoisture * 100) : null,
    et0Today: Number(et0Today.toFixed(1)),
  };
}

/**
 * Generates a concise <=25-word "Today in one line" summary from live numbers (no hallucinations).
 */
export function generateOneLineSummary({ current, daily, aqi, language = "en" }) {
  if (!current) return "";
  const rainToday = daily?.precipitation_sum?.[0] ?? current.precipitation ?? 0;
  const temp = Math.round(current.temperature_2m ?? 25);
  const wind = Math.round(current.wind_speed_10m ?? 0);

  if (language === "hi") {
    const sky = rainToday >= 5 ? "बारिश की संभावना" : "मौसम साफ और शुष्क";
    const air = aqi > 150 ? `AQI ${aqi} (खराब) — खेत में मास्क पहनें।` : `तापमान ${temp}°C, हवा ${wind} km/h।`;
    return `${sky}। ${air}`;
  }

  const sky =
    rainToday >= 15
      ? `Heavy rain (${rainToday} mm)`
      : rainToday >= 1
      ? `Light rain (${rainToday} mm)`
      : "Clear and dry";
  const air =
    aqi !== null && aqi !== undefined && aqi > 150
      ? `Air is unhealthy (AQI ${aqi}), so wear a mask in the fields.`
      : `Temp ${temp}°C with ${wind} km/h wind — good for routine field work.`;

  return `${sky}. ${air}`;
}
