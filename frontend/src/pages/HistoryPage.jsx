import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { useWeatherContext } from "../context/WeatherContext.jsx";

export default function HistoryPage() {
  const { city, weatherData, isOffline } = useWeatherContext();
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(
      `/api/history?lat=${city.latitude}&lon=${city.longitude}&cityName=${encodeURIComponent(city.name)}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        let data = null;
        try {
          data = await res.json();
        } catch {
          throw new Error(`Server returned HTTP ${res.status}`);
        }
        if (!res.ok) throw new Error(data?.error || "Failed to load 6-month history");
        return data;
      })
      .then((data) => {
        setHistoryData(data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [city.latitude, city.longitude, city.name]);

  // 24-Hour Spray & Irrigation Planner Matrix derived from hourly forecast
  const hourlyPlanner = useMemo(() => {
    const hourly = weatherData?.hourly;
    if (!hourly?.time) return [];

    return hourly.time.slice(0, 24).map((timeStr, idx) => {
      const hourLabel = timeStr.slice(11, 16);
      const temp = hourly.temperature_2m?.[idx] ?? 25;
      const wind = hourly.wind_speed_10m?.[idx] ?? 10;
      const rain = hourly.precipitation?.[idx] ?? 0;
      const rainProb = hourly.precipitation_probability?.[idx] ?? 0;

      // Safe to spray: wind < 15 km/h, rain == 0, rainProb < 35%, temp < 35°C
      let sprayStatus = "SAFE";
      let sprayReason = "Calm & dry";
      if (rain > 0 || rainProb >= 35) {
        sprayStatus = "AVOID";
        sprayReason = "Rain wash-off";
      } else if (wind >= 15) {
        sprayStatus = "AVOID";
        sprayReason = "High wind drift";
      } else if (temp >= 35) {
        sprayStatus = "CAUTION";
        sprayReason = "High evaporation";
      }

      return {
        hour: hourLabel,
        temp,
        wind,
        rainProb,
        sprayStatus,
        sprayReason,
      };
    });
  }, [weatherData]);

  const summary = historyData?.summary;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
            <span>📊</span>
            <span>6-Month Seasonal Trends & Spray Planner</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Last 180 days meteorological archive & hourly field-operation window for{" "}
            <strong className="text-amber-300">{city.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          {isOffline && (
            <span className="text-xs bg-amber-950/80 border border-amber-600/60 text-amber-300 font-bold px-3 py-1.5 rounded-xl">
              💾 Offline Cached
            </span>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5"
          >
            <span>🖨️</span>
            <span>Print / Save PDF Report</span>
          </button>
        </div>
      </div>

      {/* Loading & Error */}
      {loading && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-slate-400 animate-pulse">
          📊 Fetching 6-month (180-day) climate archive for {city.name}…
        </div>
      )}

      {error && !historyData && (
        <div className="bg-rose-950/40 border border-rose-800 rounded-2xl p-5 text-rose-300 text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* 6-Month KPI Cards */}
      {summary && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <span className="text-xs text-slate-400 font-medium">6-Month Total Rain</span>
              <p className="text-2xl sm:text-3xl font-black text-sky-400 mt-1">
                {summary.totalRainMm} <span className="text-xs font-normal text-slate-400">mm</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Across {summary.rainyDays} rainy days (&ge;1 mm)
              </p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <span className="text-xs text-slate-400 font-medium">Avg Daily High</span>
              <p className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">
                {summary.avgMaxTemp ?? "—"}°C
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {historyData.startDate} to {historyData.endDate}
              </p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <span className="text-xs text-slate-400 font-medium">Peak Heat Recorded</span>
              <p className="text-2xl sm:text-3xl font-black text-rose-400 mt-1">
                {summary.hottestTemp ?? "—"}°C
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Date: {summary.hottestDate || "—"}
              </p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <span className="text-xs text-slate-400 font-medium">Lowest Temp Recorded</span>
              <p className="text-2xl sm:text-3xl font-black text-cyan-400 mt-1">
                {summary.coldestTemp ?? "—"}°C
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Date: {summary.coldestDate || "—"}
              </p>
            </div>
          </div>

          {/* 6-Month Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Monthly Rainfall & Rainy Days */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <span>🌧️</span>
                  <span>6-Month Rainfall & Rainy Days</span>
                </h3>
                <span className="text-xs text-sky-400 font-medium">Monthly Archive</span>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={historyData.monthly}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
                  <XAxis dataKey="month" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
                  <YAxis yAxisId="left" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="mm" />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="d" />
                  <Tooltip contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Bar yAxisId="left" dataKey="totalRainMm" name="Rainfall (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="right" dataKey="rainyDays" name="Rainy Days" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Monthly Avg Max / Min Temperature */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <span>🌡️</span>
                  <span>6-Month Temperature Trend</span>
                </h3>
                <span className="text-xs text-amber-400 font-medium">Monthly Mean</span>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={historyData.monthly}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
                  <XAxis dataKey="month" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="°C" domain={["auto", "auto"]} />
                  <Tooltip contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Line type="monotone" dataKey="avgMaxTemp" name="Avg Max (°C)" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="avgMinTemp" name="Avg Min (°C)" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* 24-Hour Spray & Irrigation Planner Matrix */}
      {hourlyPlanner.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>🚜</span>
                <span>24-Hour Crop Spray & Field Operation Planner</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Hour-by-hour spraying suitability based on wind drift (&lt;15 km/h), rain risk, and evaporation heat.
              </p>
            </div>
            <div className="flex gap-2 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/50">✅ SAFE</span>
              <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700/50">⚠️ CAUTION</span>
              <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-700/50">❌ AVOID</span>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
            {hourlyPlanner.map((slot, idx) => {
              const colorClass =
                slot.sprayStatus === "SAFE"
                  ? "bg-emerald-950/40 border-emerald-700/50 text-emerald-300"
                  : slot.sprayStatus === "CAUTION"
                  ? "bg-amber-950/40 border-amber-700/50 text-amber-300"
                  : "bg-rose-950/40 border-rose-700/50 text-rose-300";

              return (
                <div
                  key={`${slot.hour}-${idx}`}
                  className={`border rounded-xl p-2.5 text-center flex flex-col justify-between ${colorClass}`}
                >
                  <span className="text-xs font-extrabold text-white">{slot.hour}</span>
                  <span className="text-[10px] font-bold my-1">
                    {slot.sprayStatus === "SAFE" ? "✅ SAFE" : slot.sprayStatus === "CAUTION" ? "⚠️ HEAT" : "❌ AVOID"}
                  </span>
                  <span className="text-[10px] text-slate-300 truncate" title={slot.sprayReason}>
                    {slot.sprayReason}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1">
                    {Math.round(slot.temp)}° · {Math.round(slot.wind)}km/h
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
