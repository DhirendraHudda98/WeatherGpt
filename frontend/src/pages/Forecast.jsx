import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import { getWeatherInfo, formatDate, formatTime, windDirection } from "../utils/weatherCodes.js";
import {
  HourlyTemperatureChart,
  HourlyHumidityChart,
  HourlyRainfallChart,
  WeeklyRainfallChart,
  WeeklyTempMinMaxChart,
} from "../components/Charts/WeatherCharts.jsx";

export default function Forecast() {
  const {
    city,
    weatherData,
    forecastDays,
    setForecastDays,
    loading,
    error,
    isOffline,
    lastUpdated,
  } = useWeatherContext();

  const [selectedDay, setSelectedDay] = useState(0);
  const [activeChartTab, setActiveChartTab] = useState("temperature");

  const daily = weatherData?.daily;
  const hourly = weatherData?.hourly;

  const dayIndex = daily?.time && selectedDay < daily.time.length ? selectedDay : 0;
  const selectedDate = daily?.time?.[dayIndex];
  const maxT = daily?.temperature_2m_max?.[dayIndex];
  const minT = daily?.temperature_2m_min?.[dayIndex];
  const rainSum = daily?.precipitation_sum?.[dayIndex] ?? 0;
  const rainProb = daily?.precipitation_probability_max?.[dayIndex] ?? 0;
  const windM = daily?.wind_speed_10m_max?.[dayIndex] ?? 0;
  const uvM = daily?.uv_index_max?.[dayIndex] ?? 0;
  const sunrise = daily?.sunrise?.[dayIndex];
  const sunset = daily?.sunset?.[dayIndex];
  const wCode = daily?.weather_code?.[dayIndex] ?? 0;
  const wInfo = getWeatherInfo(wCode);

  // 24-hour hourly sequence for selected day
  const hourlyStart = dayIndex * 24;
  const hourlySlice = hourly?.time ? hourly.time.slice(hourlyStart, hourlyStart + 24) : [];

  return (
    <div className="space-y-6">
      {/* Header with 3, 7, 16 day selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
            <span>📅</span>
            <span>Multi-Day Forecast Intelligence</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {city.name} · Coordinates: {Number(city.latitude).toFixed(2)}°, {Number(city.longitude).toFixed(2)}°
            {isOffline && " · Offline Cached Forecast"}
          </p>
        </div>

        {/* Days Selector: 3, 7, 16 days + 6M Trends link */}
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/history"
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <span>📊</span>
            <span>6M Seasonal Trends</span>
          </Link>
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 p-1 rounded-2xl self-start sm:self-auto shadow-inner">
          <span className="text-xs text-slate-400 px-2 font-medium">Horizon:</span>
          {[3, 7, 16].map((d) => (
            <button
              key={d}
              onClick={() => {
                setForecastDays(d);
                setSelectedDay(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                forecastDays === d
                  ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-950/40"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              }`}
            >
              {d} Days
            </button>
          ))}
          </div>
        </div>
      </div>

      {loading && !weatherData && (
        <div className="p-8 text-center text-slate-400 animate-pulse">
          Loading {forecastDays}-day meteorological forecast…
        </div>
      )}

      {error && !weatherData && (
        <div className="p-4 bg-rose-950/50 border border-rose-800 text-rose-300 rounded-2xl text-sm">
          ⚠️ {error}
        </div>
      )}

      {weatherData && (
        <>
          {/* Daily Cards Horizontal Carousel */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                Select a day for hourly timeline & agro advice:
              </span>
              <span className="text-xs text-amber-400 font-semibold">
                Viewing Day {dayIndex + 1} of {daily?.time?.length || forecastDays}
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-3 scrollbar-thin">
              {daily?.time?.map((dateStr, idx) => {
                const info = getWeatherInfo(daily.weather_code?.[idx]);
                const isSelected = dayIndex === idx;
                return (
                  <button
                    key={dateStr}
                    onClick={() => setSelectedDay(idx)}
                    className={`flex-shrink-0 w-36 text-left p-3.5 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/40 -translate-y-1 shadow-lg shadow-amber-950/30"
                        : "bg-slate-900/80 border-slate-800 hover:border-slate-700 hover:bg-slate-850"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className={`text-xs font-bold uppercase ${isSelected ? "text-amber-300" : "text-slate-400"}`}>
                        {formatDate(dateStr)}
                      </p>
                      <span className="text-xl">{info.emoji}</span>
                    </div>

                    <div className="flex items-baseline gap-1 my-2">
                      <span className="text-xl font-black text-white">
                        {daily.temperature_2m_max?.[idx] != null ? `${Math.round(daily.temperature_2m_max[idx])}°` : "—"}
                      </span>
                      <span className="text-xs text-slate-400">
                        / {daily.temperature_2m_min?.[idx] != null ? `${Math.round(daily.temperature_2m_min[idx])}°` : "—"}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-300 font-medium truncate mb-2">
                      {info.label}
                    </p>

                    <div className="space-y-1 text-[11px] text-slate-400 border-t border-slate-800 pt-2">
                      <div className="flex justify-between">
                        <span>Rain:</span>
                        <span className="text-sky-300 font-semibold">
                          {daily.precipitation_sum?.[idx] ?? 0} mm
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Prob:</span>
                        <span className="text-indigo-300 font-semibold">
                          {daily.precipitation_probability_max?.[idx] ?? 0}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Wind:</span>
                        <span className="text-slate-200">
                          {daily.wind_speed_10m_max?.[idx] != null ? `${Math.round(daily.wind_speed_10m_max[idx])} km/h` : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>UV:</span>
                        <span className="text-amber-300">
                          {daily.uv_index_max?.[idx] ?? "—"}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Day Summary Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{wInfo.emoji}</span>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    {formatDate(selectedDate)} — {wInfo.label}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Day {dayIndex + 1} Detailed Meteorological Parameters
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-center text-xs text-slate-300">
                <span>🌅 Sunrise: <strong className="text-amber-300">{formatTime(sunrise)}</strong></span>
                <span>🌇 Sunset: <strong className="text-rose-300">{formatTime(sunset)}</strong></span>
              </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                <span className="text-xs text-slate-400">Temperature Span</span>
                <p className="text-lg font-bold text-white mt-1">
                  {minT ?? "—"}°C <span className="text-slate-400 font-normal">to</span> {maxT ?? "—"}°C
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                <span className="text-xs text-slate-400">Total Rainfall</span>
                <p className="text-lg font-bold text-sky-400 mt-1">
                  {rainSum} mm <span className="text-xs text-slate-400 font-normal">({rainProb}% max)</span>
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                <span className="text-xs text-slate-400">Peak Wind Speed</span>
                <p className="text-lg font-bold text-amber-300 mt-1">
                  {windM} km/h
                </p>
              </div>
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                <span className="text-xs text-slate-400">Solar UV Index</span>
                <p className="text-lg font-bold text-orange-400 mt-1">
                  {uvM} / 12
                </p>
              </div>
            </div>

            {/* Agro Spray & Field Feasibility Advisory */}
            <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-4 text-xs leading-relaxed flex items-start gap-2.5">
              <span className="text-xl">🚜</span>
              <div>
                <span className="font-bold text-amber-300">Field Operations & Spray Feasibility: </span>
                {windM > 25 ? (
                  <span className="text-rose-300">
                    High wind speeds ({windM} km/h) make foliar pesticide or herbicide spraying unsafe due to high spray drift. Postpone spraying.
                  </span>
                ) : rainSum > 5 ? (
                  <span className="text-amber-300">
                    Expected rain of {rainSum} mm will wash away chemical applications. Withhold pesticide and fertilizer applications.
                  </span>
                ) : (
                  <span className="text-emerald-300">
                    Conditions are optimal for open-field crop spraying, irrigation, and tractor field work. Low drift and no wash-off risk.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 24-Hour Hourly Timeline for Selected Day */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl">
            <h3 className="text-sm sm:text-base font-bold text-white mb-3 flex items-center justify-between">
              <span>🕒 24-Hour Hourly Sequence ({formatDate(selectedDate)})</span>
              <span className="text-xs text-slate-400 font-normal">Scroll horizontally →</span>
            </h3>

            <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
              {hourlySlice.map((timeStr, i) => {
                const idx = hourlyStart + i;
                const timeLabel = timeStr.slice(11, 16);
                const t = hourly?.temperature_2m?.[idx];
                const hum = hourly?.relative_humidity_2m?.[idx];
                const r = hourly?.precipitation?.[idx] ?? 0;
                const rProb = hourly?.precipitation_probability?.[idx] ?? 0;
                const w = hourly?.wind_speed_10m?.[idx];
                const code = hourly?.weather_code?.[idx] ?? 0;
                const hInfo = getWeatherInfo(code);

                return (
                  <div
                    key={timeStr}
                    className="flex-shrink-0 w-24 bg-slate-950/60 border border-slate-800 rounded-2xl p-2.5 text-center flex flex-col justify-between"
                  >
                    <span className="text-xs font-semibold text-slate-400">{timeLabel}</span>
                    <span className="text-xl my-1">{hInfo.emoji}</span>
                    <span className="text-sm font-bold text-white">
                      {t != null ? `${Math.round(t)}°C` : "—"}
                    </span>
                    <div className="text-[10px] text-slate-400 space-y-0.5 mt-2 border-t border-slate-800 pt-1.5">
                      <p className="text-sky-300">{r > 0 ? `${r}mm` : `${rProb}%`}</p>
                      <p>{hum != null ? `${hum}% hum` : "— hum"}</p>
                      <p>{w != null ? `${Math.round(w)} km/h` : "— km/h"}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charts Section with Tab Switcher */}
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>📈</span>
                <span>Forecast Analytics & Charts</span>
              </h2>

              <div className="flex gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl">
                {[
                  { id: "temperature", label: "24h Temperature" },
                  { id: "humidity", label: "24h Humidity" },
                  { id: "rainfall", label: "24h Rainfall" },
                  { id: "weekly-temp", label: "Weekly Temp Trend" },
                  { id: "weekly-rain", label: "Weekly Rainfall" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveChartTab(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      activeChartTab === tab.id
                        ? "bg-amber-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Display Active Chart */}
            <div>
              {activeChartTab === "temperature" && (
                <HourlyTemperatureChart hourly={hourly} dayIndex={dayIndex} />
              )}
              {activeChartTab === "humidity" && (
                <HourlyHumidityChart hourly={hourly} dayIndex={dayIndex} />
              )}
              {activeChartTab === "rainfall" && (
                <HourlyRainfallChart hourly={hourly} dayIndex={dayIndex} />
              )}
              {activeChartTab === "weekly-temp" && (
                <WeeklyTempMinMaxChart daily={daily} />
              )}
              {activeChartTab === "weekly-rain" && (
                <WeeklyRainfallChart daily={daily} />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
