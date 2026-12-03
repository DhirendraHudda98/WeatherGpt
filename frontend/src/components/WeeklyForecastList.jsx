import React from "react";
import { getWeatherInfo, formatDate, formatTemp } from "../utils/weatherCodes.js";
import { useWeatherContext } from "../context/WeatherContext.jsx";

export default function WeeklyForecastList({ daily }) {
  const { units } = useWeatherContext();
  if (!daily?.time?.length) return null;

  const weekMin = Math.min(...(daily.temperature_2m_min || [10]));
  const weekMax = Math.max(...(daily.temperature_2m_max || [35]));
  const span = weekMax - weekMin || 1;

  return (
    <section aria-label="7-day forecast" className="glass-card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-bold flex items-center gap-2">
          <span aria-hidden="true">📅</span>
          <span>7-Day Forecast</span>
        </h3>
        <span className="text-xs" style={{ color: "var(--muted)" }}>Rainy days highlighted</span>
      </div>

      <div className="divide-y divide-white/10">
        {daily.time.slice(0, 7).map((dateStr, i) => {
          const minT = daily.temperature_2m_min?.[i] ?? 15;
          const maxT = daily.temperature_2m_max?.[i] ?? 28;
          const rain = daily.precipitation_sum?.[i] ?? 0;
          const prob = daily.precipitation_probability_max?.[i] ?? 0;
          const isRainy = rain >= 2 || prob >= 50;
          const info = getWeatherInfo(daily.weather_code?.[i] ?? 0, false);

          const leftPct = ((minT - weekMin) / span) * 100;
          const widthPct = Math.max(8, ((maxT - minT) / span) * 100);

          return (
            <div
              key={dateStr}
              className={`py-2.5 px-2 rounded-xl grid grid-cols-12 items-center gap-2 text-xs sm:text-sm ${
                isRainy ? "bg-sky-500/10" : ""
              }`}
            >
              <div className="col-span-4 sm:col-span-3 font-bold">
                {i === 0 ? "Today" : formatDate(dateStr)}
              </div>

              <div className="col-span-2 flex items-center gap-1.5">
                <span className="text-lg" aria-hidden="true">{info.emoji}</span>
                <span className="text-xs text-sky-400 font-semibold">
                  {prob > 0 ? `${prob}%` : ""}
                  {rain > 0 ? ` (${rain}mm)` : ""}
                </span>
              </div>

              <div className="col-span-6 sm:col-span-7 flex items-center gap-2">
                <span className="w-9 text-right font-semibold text-sky-400">
                  {formatTemp(minT, units.temp)}°
                </span>
                <div className="flex-1 h-2 rounded-full bg-white/10 relative overflow-hidden" aria-hidden="true">
                  <div
                    className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                </div>
                <span className="w-9 font-bold text-rose-400">
                  {formatTemp(maxT, units.temp)}°
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
