import React, { useEffect, useState } from "react";
import {
  getWeatherInfo,
  windDirection,
  formatTime,
  isNightInCity,
  formatRelativeTime,
  getPeakUvInfo,
  formatTemp,
  formatWind,
} from "../utils/weatherCodes.js";
import { generateOneLineSummary } from "../utils/agroRules.js";
import { useWeatherContext } from "../context/WeatherContext.jsx";

/**
 * Merged Wind Tile: Rotating Compass Dial + Speed + Gusts + Direction Text
 */
function UnifiedWindTile({ deg = 0, speed = 0, gusts, windUnit = "kmh" }) {
  const safeDeg = deg ?? 0;
  const dir = windDirection(safeDeg);
  const unitLabel = windUnit === "ms" ? "m/s" : "km/h";

  return (
    <div
      className="glass-metric flex flex-col justify-between h-full"
      aria-label={`Wind speed ${formatWind(speed, windUnit)} ${unitLabel} from ${dir} (${safeDeg} degrees)`}
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
          <span aria-hidden="true">💨</span> Wind
        </span>
        <span className="font-extrabold text-amber-300">{dir} ({safeDeg}°)</span>
      </div>

      <div className="flex items-center gap-3 my-1.5">
        <div className="relative w-14 h-14 flex-shrink-0 flex items-center justify-center">
          <svg className="w-full h-full" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" stroke="var(--border)" strokeWidth="3" fill="none" />
            <text x="50" y="18" textAnchor="middle" fill="#ef4444" fontSize="13" fontWeight="bold">N</text>
            <text x="86" y="54" textAnchor="middle" fill="var(--muted)" fontSize="11" fontWeight="bold">E</text>
            <text x="50" y="92" textAnchor="middle" fill="var(--muted)" fontSize="11" fontWeight="bold">S</text>
            <text x="14" y="54" textAnchor="middle" fill="var(--muted)" fontSize="11" fontWeight="bold">W</text>
            <circle cx="50" cy="50" r="4" fill="#f59e0b" />
          </svg>
          <div
            className="absolute inset-0 flex items-center justify-center transition-transform duration-500 pointer-events-none"
            style={{ transform: `rotate(${safeDeg}deg)` }}
          >
            <svg className="w-10 h-10" viewBox="0 0 80 80" aria-hidden="true">
              <polygon points="40,12 45,40 40,35 35,40" fill="#ef4444" />
              <polygon points="40,68 45,40 40,35 35,40" fill="#94a3b8" />
            </svg>
          </div>
        </div>

        <div>
          <div className="text-xl font-black">
            {formatWind(speed, windUnit)} <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>{unitLabel}</span>
          </div>
          {gusts !== undefined && gusts !== null && (
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Gusts: {formatWind(gusts, windUnit)} {unitLabel}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Count-up animation hook for temperature (respects prefers-reduced-motion)
 */
function useCountUp(target) {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || target === "—" || Number.isNaN(Number(target))) {
      setDisplay(target);
      return;
    }
    const startVal = Number(display) || 0;
    const endVal = Number(target);
    if (startVal === endVal) return;
    let frame = 0;
    const totalFrames = 14;
    const timer = setInterval(() => {
      frame += 1;
      const next = Math.round(startVal + ((endVal - startVal) * frame) / totalFrames);
      setDisplay(next);
      if (frame >= totalFrames) clearInterval(timer);
    }, 20);
    return () => clearInterval(timer);
  }, [target]);
  return display;
}

export default function WeatherCard({ forecast, city, isOffline, lastUpdated, airQualityData }) {
  const { t, units, language, favoriteCities, toggleFavoriteCity } = useWeatherContext();

  if (!forecast?.current) {
    return (
      <div className="glass-card p-8 text-center" style={{ color: "var(--muted)" }}>
        <p className="text-lg font-bold">🌤️ No current weather data available.</p>
        <p className="text-xs mt-1">Search for a city or connect to the internet.</p>
      </div>
    );
  }

  const { current, daily, hourly, timezone } = forecast;
  const resolvedTz = timezone && timezone !== "auto" ? timezone : city?.timezone;
  const isNight = isNightInCity({ current, daily, timezone: resolvedTz });
  const weather = getWeatherInfo(current.weather_code, isNight);
  const sunrise = daily?.sunrise?.[0];
  const sunset = daily?.sunset?.[0];

  const relTime = formatRelativeTime(lastUpdated);
  const ageBadgeColor =
    relTime.tier === "stale"
      ? "text-rose-400"
      : relTime.tier === "aging"
      ? "text-amber-300"
      : "";

  const currentUv = current.uv_index ?? 0;
  const { peakUv, peakHour } = getPeakUvInfo(hourly, daily);

  const aqiVal = airQualityData?.current?.us_aqi ?? airQualityData?.current?.european_aqi ?? null;
  const oneLineSummary = generateOneLineSummary({ current, daily, aqi: aqiVal, language });

  const displayTemp = useCountUp(formatTemp(current.temperature_2m, units.temp));
  const feelsLikeVal = formatTemp(current.apparent_temperature, units.temp);
  const tempDiff = Math.abs((current.apparent_temperature ?? 0) - (current.temperature_2m ?? 0));

  const rainChance = daily?.precipitation_probability_max?.[0] ?? hourly?.precipitation_probability?.[0] ?? 0;
  const visibilityKm = current.visibility !== undefined ? (current.visibility / 1000).toFixed(1) : null;
  const cloudCover = current.cloud_cover;
  const dewPoint = current.dew_point_2m;

  const isFav = favoriteCities.some(
    (f) => f?.name && city?.name && f.name.toLowerCase() === city.name.toLowerCase()
  );
  const latVal = Number(city?.latitude ?? 0);
  const lonVal = Number(city?.longitude ?? 0);
  const latLabel = `${Math.abs(latVal).toFixed(2)}°${latVal >= 0 ? "N" : "S"}`;
  const lonLabel = `${Math.abs(lonVal).toFixed(2)}°${lonVal >= 0 ? "E" : "W"}`;

  return (
    <div className={`glass-card p-5 sm:p-6 relative overflow-hidden h-full flex flex-col justify-between ${isNight ? "glass-card-night" : ""}`}>
      {/* Night Stars or Day Ambient Glow */}
      {isNight ? (
        <div className="absolute top-3 right-6 text-xs opacity-50 pointer-events-none select-none" aria-hidden="true">
          ✦ &nbsp; ✧ &nbsp; ★
        </div>
      ) : (
        <div className="absolute -top-20 -right-20 w-56 h-56 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" aria-hidden="true" />
      )}

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3 pb-4 border-b" style={{ borderColor: "var(--border)" }}>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {city?.name || "Selected Location"}
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/10 border" style={{ borderColor: "var(--border)" }}>
              {city?.country || "India"}
            </span>
            <button
              type="button"
              onClick={() => toggleFavoriteCity(city)}
              aria-label={isFav ? `Remove ${city?.name} from favorites` : `Save ${city?.name} to favorites`}
              title={isFav ? "Starred city" : "Star this city"}
              className="text-base px-1.5 py-0.5 rounded-lg hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none"
            >
              {isFav ? "⭐" : "☆"}
            </button>
          </div>

          <p className="text-xs mt-1 flex items-center flex-wrap gap-2" style={{ color: "var(--muted)" }}>
            <span>📍 {latLabel}, {lonLabel}</span>
            <span>·</span>
            <span>🌐 {resolvedTz || "Asia/Kolkata"}</span>
            <span>·</span>
            <span title={`Exact time: ${relTime.exact}`} className={`font-semibold ${ageBadgeColor}`}>
              🕒 {relTime.relative}
            </span>
          </p>

          {/* Today in one line AI/Template Summary */}
          {oneLineSummary && (
            <p className="mt-2 text-xs sm:text-sm font-medium text-amber-300">
              ✨ {oneLineSummary}
            </p>
          )}
        </div>

        <span className="text-xs font-bold px-2.5 py-1 rounded-xl border bg-white/5" style={{ borderColor: "var(--border)" }}>
          {isNight ? "🌙 Night" : "☀️ Day"}
        </span>
      </div>

      {/* Main Temperature & Sun/High-Low Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5 items-center">
        <div className="flex items-center gap-4">
          <span className="text-5xl sm:text-6xl drop-shadow-md" aria-hidden="true">{weather.emoji}</span>
          <div>
            <div className="text-4xl sm:text-5xl font-black tracking-tight flex items-start">
              <span>{displayTemp}</span>
              <span className="text-xl sm:text-2xl text-amber-400 font-bold ml-0.5">°{units.temp}</span>
            </div>
            <p className="text-sm font-bold text-amber-300 capitalize">{weather.label}</p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Feels like <strong>{feelsLikeVal}°{units.temp}</strong>
              {tempDiff >= 3 && (
                <span> ({current.apparent_temperature > current.temperature_2m ? "humid heat" : "wind chill"})</span>
              )}
            </p>
          </div>
        </div>

        {/* Sunrise & Sunset */}
        <div className="glass-metric flex items-center justify-around">
          <div className="text-center">
            <span className="text-lg" aria-hidden="true">🌅</span>
            <p className="text-xs font-semibold mt-0.5" style={{ color: "var(--muted)" }}>{t("sunrise")}</p>
            <p className="text-xs font-bold text-amber-300">{formatTime(sunrise)}</p>
          </div>
          <div className="h-8 w-px" style={{ background: "var(--border)" }} />
          <div className="text-center">
            <span className="text-lg" aria-hidden="true">🌇</span>
            <p className="text-xs font-semibold mt-0.5" style={{ color: "var(--muted)" }}>{t("sunset")}</p>
            <p className="text-xs font-bold text-rose-400">{formatTime(sunset)}</p>
          </div>
        </div>

        {/* High / Low Today */}
        <div className="glass-metric flex items-center justify-around">
          <div className="text-center">
            <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>{t("todayHigh")}</p>
            <p className="text-lg font-black text-rose-400">
              {formatTemp(daily?.temperature_2m_max?.[0], units.temp)}°{units.temp}
            </p>
          </div>
          <div className="h-8 w-px" style={{ background: "var(--border)" }} />
          <div className="text-center">
            <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>{t("todayLow")}</p>
            <p className="text-lg font-black text-sky-400">
              {formatTemp(daily?.temperature_2m_min?.[0], units.temp)}°{units.temp}
            </p>
          </div>
        </div>
      </div>

      {/* Tight Core Metrics Grid (Merged Wind + Night-aware UV) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">💧</span> {t("humidity")}
          </span>
          <div className="text-2xl font-black text-sky-400 mt-1">
            {current.relative_humidity_2m != null ? `${current.relative_humidity_2m}%` : "—"}
          </div>
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">🌧️</span> {t("precipitation")}
          </span>
          <div className="text-2xl font-black text-blue-400 mt-1">
            {current.precipitation ?? 0} <span className="text-xs font-semibold">mm</span>
          </div>
          <span className="text-xs" style={{ color: "var(--muted)" }}>Chance: {rainChance}%</span>
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">🧭</span> {t("barometer")}
          </span>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            {current.surface_pressure != null ? Math.round(current.surface_pressure) : "—"}{" "}
            <span className="text-xs font-semibold">hPa</span>
          </div>
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">☀️</span> Solar UV
          </span>
          <div className="text-xl font-black text-amber-400 mt-1">
            {isNight ? "UV 0 — Night" : `${currentUv} / 12`}
          </div>
          {peakUv !== null && (
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              Peak: {peakUv}{peakHour ? ` (${peakHour})` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Unified Wind Compass + Extra Metrics (Visibility, Cloud Cover, Dew Point) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <UnifiedWindTile
            deg={current.wind_direction_10m}
            speed={current.wind_speed_10m}
            gusts={current.wind_gusts_10m}
            windUnit={units.wind}
          />
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">👁️</span> Visibility
          </span>
          <div className="text-2xl font-black mt-1">
            {visibilityKm ?? "—"} <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>km</span>
          </div>
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">☁️</span> Cloud Cover
          </span>
          <div className="text-2xl font-black text-sky-300 mt-1">
            {cloudCover ?? "—"}<span className="text-xs font-semibold">%</span>
          </div>
        </div>

        <div className="glass-metric flex flex-col justify-center">
          <span className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--muted)" }}>
            <span aria-hidden="true">🌡️</span> Dew Point
          </span>
          <div className="text-2xl font-black text-emerald-300 mt-1">
            {formatTemp(dewPoint, units.temp)}<span className="text-xs font-semibold">°{units.temp}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
