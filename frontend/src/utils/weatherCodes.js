// Open-Meteo WMO weather code → human-readable label + day/night emoji
export const WEATHER_CODES = {
  0: { label: "Clear Sky", emoji: "☀️", nightEmoji: "🌙" },
  1: { label: "Mainly Clear", emoji: "🌤️", nightEmoji: "🌙" },
  2: { label: "Partly Cloudy", emoji: "⛅", nightEmoji: "☁️" },
  3: { label: "Overcast", emoji: "☁️", nightEmoji: "☁️" },
  45: { label: "Foggy", emoji: "🌫️", nightEmoji: "🌫️" },
  48: { label: "Icy Fog", emoji: "🌫️", nightEmoji: "🌫️" },
  51: { label: "Light Drizzle", emoji: "🌦️", nightEmoji: "🌧️" },
  53: { label: "Moderate Drizzle", emoji: "🌦️", nightEmoji: "🌧️" },
  55: { label: "Dense Drizzle", emoji: "🌧️", nightEmoji: "🌧️" },
  61: { label: "Slight Rain", emoji: "🌧️", nightEmoji: "🌧️" },
  63: { label: "Moderate Rain", emoji: "🌧️", nightEmoji: "🌧️" },
  65: { label: "Heavy Rain", emoji: "🌧️", nightEmoji: "🌧️" },
  71: { label: "Slight Snow", emoji: "❄️", nightEmoji: "❄️" },
  73: { label: "Moderate Snow", emoji: "🌨️", nightEmoji: "🌨️" },
  75: { label: "Heavy Snow", emoji: "❄️", nightEmoji: "❄️" },
  77: { label: "Snow Grains", emoji: "🌨️", nightEmoji: "🌨️" },
  80: { label: "Light Showers", emoji: "🌦️", nightEmoji: "🌧️" },
  81: { label: "Moderate Showers", emoji: "🌧️", nightEmoji: "🌧️" },
  82: { label: "Violent Showers", emoji: "⛈️", nightEmoji: "⛈️" },
  85: { label: "Snow Showers", emoji: "🌨️", nightEmoji: "🌨️" },
  86: { label: "Heavy Snow Showers", emoji: "❄️", nightEmoji: "❄️" },
  95: { label: "Thunderstorm", emoji: "⛈️", nightEmoji: "⛈️" },
  96: { label: "Thunderstorm w/ Hail", emoji: "⛈️", nightEmoji: "⛈️" },
  99: { label: "Severe Thunderstorm", emoji: "⛈️", nightEmoji: "⛈️" },
};

export function getWeatherInfo(code, isNight = false) {
  const entry = WEATHER_CODES[code] ?? { label: "Unknown", emoji: "🌡️", nightEmoji: "🌡️" };
  return {
    label: entry.label,
    emoji: isNight ? entry.nightEmoji : entry.emoji,
  };
}

/**
 * Computes whether it is currently night in the city's own timezone
 * by comparing local city HH:MM against today's sunrise & sunset HH:MM.
 */
export function isNightInCity({ current, daily, timezone, nowDate = new Date() }) {
  const sunriseIso = daily?.sunrise?.[0];
  const sunsetIso = daily?.sunset?.[0];

  if (sunriseIso && sunsetIso && sunriseIso.includes("T") && sunsetIso.includes("T")) {
    try {
      let cityHHMM;
      if (timezone && timezone !== "auto") {
        const parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: timezone,
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(nowDate);
        const h = parts.find((p) => p.type === "hour")?.value || "12";
        const m = parts.find((p) => p.type === "minute")?.value || "00";
        cityHHMM = `${h === "24" ? "00" : h}:${m}`;
      } else if (current?.time?.includes("T")) {
        cityHHMM = current.time.slice(11, 16);
      }

      if (cityHHMM) {
        const riseHHMM = sunriseIso.slice(11, 16);
        const setHHMM = sunsetIso.slice(11, 16);
        return cityHHMM < riseHHMM || cityHHMM >= setHHMM;
      }
    } catch {
      // Fallback to is_day below
    }
  }

  if (current?.is_day !== undefined && current?.is_day !== null) {
    return current.is_day === 0;
  }
  return false;
}

/**
 * Formats an ISO timestamp into relative age ("Updated just now / 12 min ago / 2h ago")
 * with exact time (no seconds) for tooltip and freshness tier (<3h neutral, 3-6h amber, >6h red).
 */
export function formatRelativeTime(isoString, nowMs = Date.now()) {
  if (!isoString) {
    return { relative: "Updated just now", exact: "Just now", hours: 0, tier: "fresh" };
  }
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) {
    return { relative: "Updated just now", exact: String(isoString), hours: 0, tier: "fresh" };
  }
  const diffMs = Math.max(0, nowMs - ts);
  const mins = Math.floor(diffMs / 60000);
  const hours = diffMs / 3600000;

  let relative = "Updated just now";
  if (mins >= 1 && mins < 60) relative = `Updated ${mins} min ago`;
  else if (hours >= 1 && hours < 24) relative = `Updated ${Math.floor(hours)}h ago`;
  else if (hours >= 24) relative = `Updated ${Math.floor(hours / 24)}d ago`;

  let tier = "fresh";
  if (hours >= 6) tier = "stale";
  else if (hours >= 3) tier = "aging";

  const exact = new Date(ts).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return { relative, exact, hours, tier };
}

/**
 * Returns today's peak UV and its hour from hourly data
 */
export function getPeakUvInfo(hourly, daily) {
  const peakUv = daily?.uv_index_max?.[0] ?? null;
  let peakHour = null;
  if (hourly?.uv_index && hourly?.time) {
    let maxVal = -1;
    for (let i = 0; i < Math.min(24, hourly.uv_index.length); i++) {
      const val = hourly.uv_index[i] ?? 0;
      if (val > maxVal) {
        maxVal = val;
        peakHour = hourly.time[i]?.slice(11, 16) || null;
      }
    }
  }
  return { peakUv, peakHour };
}

export function formatTemp(celsius, unit = "C") {
  if (celsius === undefined || celsius === null || Number.isNaN(Number(celsius))) return "—";
  const val = Number(celsius);
  return unit === "F" ? Math.round((val * 9) / 5 + 32) : Math.round(val);
}

export function formatWind(kmh, unit = "kmh") {
  if (kmh === undefined || kmh === null || Number.isNaN(Number(kmh))) return "—";
  const val = Number(kmh);
  return unit === "ms" ? (val / 3.6).toFixed(1) : Math.round(val);
}

export function formatTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

export function windDirection(degrees) {
  if (degrees === undefined || degrees === null) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(degrees / 45) % 8];
}

export function isStale(isoString, minutes = 30) {
  if (!isoString) return true;
  return Date.now() - new Date(isoString).getTime() > minutes * 60 * 1000;
}
