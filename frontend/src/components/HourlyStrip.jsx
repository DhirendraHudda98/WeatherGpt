import React from "react";
import { getWeatherInfo, formatTemp } from "../utils/weatherCodes.js";
import { useWeatherContext } from "../context/WeatherContext.jsx";

export default function HourlyStrip({ hourly, daily }) {
  const { units } = useWeatherContext();
  if (!hourly?.time?.length) return null;

  const sunriseHHMM = daily?.sunrise?.[0]?.slice(11, 16) || "06:00";
  const sunsetHHMM = daily?.sunset?.[0]?.slice(11, 16) || "18:00";

  const nowHour = new Date().getHours();
  const next24 = hourly.time.slice(0, 24).map((tStr, i) => {
    const hhmm = tStr.slice(11, 16);
    const hourInt = parseInt(hhmm.slice(0, 2), 10);
    const isNight = hhmm < sunriseHHMM || hhmm >= sunsetHHMM;
    const info = getWeatherInfo(hourly.weather_code?.[i] ?? 0, isNight);
    return {
      time: hhmm,
      isNow: hourInt === nowHour,
      emoji: info.emoji,
      label: info.label,
      temp: formatTemp(hourly.temperature_2m?.[i], units.temp),
      rainProb: hourly.precipitation_probability?.[i] ?? 0,
    };
  });

  return (
    <section aria-label="Next 24 hours hourly forecast" className="glass-card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-bold flex items-center gap-2">
          <span aria-hidden="true">🕒</span>
          <span>Next 24 Hours</span>
        </h3>
        <span className="text-xs" style={{ color: "var(--muted)" }}>Scroll →</span>
      </div>

      <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
        {next24.map((h, idx) => (
          <div
            key={`${h.time}-${idx}`}
            className={`flex-shrink-0 w-20 rounded-2xl p-2.5 text-center border transition-colors ${
              h.isNow
                ? "bg-amber-500/20 border-amber-400 ring-1 ring-amber-400/50"
                : "glass-metric"
            }`}
          >
            <p className={`text-xs font-bold ${h.isNow ? "text-amber-300" : ""}`} style={{ color: h.isNow ? undefined : "var(--muted)" }}>
              {h.isNow ? "Now" : h.time}
            </p>
            <span className="text-xl block my-1.5" title={h.label} aria-hidden="true">{h.emoji}</span>
            <p className="text-sm font-black">{h.temp}°{units.temp}</p>
            <p className="text-xs text-sky-400 font-semibold mt-0.5">💧 {h.rainProb}%</p>
          </div>
        ))}
      </div>
    </section>
  );
}
