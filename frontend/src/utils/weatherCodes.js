// Open-Meteo weather code → human-readable label + emoji
export const WEATHER_CODES = {
  0: { label: "Clear Sky", emoji: "☀️" },
  1: { label: "Mainly Clear", emoji: "🌤️" },
  2: { label: "Partly Cloudy", emoji: "⛅" },
  3: { label: "Overcast", emoji: "☁️" },
  45: { label: "Foggy", emoji: "🌫️" },
  48: { label: "Icy Fog", emoji: "🌫️" },
  51: { label: "Light Drizzle", emoji: "🌦️" },
  53: { label: "Moderate Drizzle", emoji: "🌦️" },
  55: { label: "Dense Drizzle", emoji: "🌧️" },
  61: { label: "Slight Rain", emoji: "🌧️" },
  63: { label: "Moderate Rain", emoji: "🌧️" },
  65: { label: "Heavy Rain", emoji: "🌧️" },
  71: { label: "Slight Snow", emoji: "❄️" },
  73: { label: "Moderate Snow", emoji: "🌨️" },
  75: { label: "Heavy Snow", emoji: "❄️" },
  77: { label: "Snow Grains", emoji: "🌨️" },
  80: { label: "Light Showers", emoji: "🌦️" },
  81: { label: "Moderate Showers", emoji: "🌧️" },
  82: { label: "Violent Showers", emoji: "⛈️" },
  85: { label: "Snow Showers", emoji: "🌨️" },
  86: { label: "Heavy Snow Showers", emoji: "❄️" },
  95: { label: "Thunderstorm", emoji: "⛈️" },
  96: { label: "Thunderstorm w/ Hail", emoji: "⛈️" },
  99: { label: "Severe Thunderstorm", emoji: "⛈️" },
};

export function getWeatherInfo(code) {
  return WEATHER_CODES[code] ?? { label: "Unknown", emoji: "🌡️" };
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
