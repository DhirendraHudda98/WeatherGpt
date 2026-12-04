import React, { Suspense, lazy } from "react";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import { AirQualityChart } from "../components/Charts/WeatherCharts.jsx";
import { CardSkeleton } from "../components/Skeleton.jsx";

const WeatherMap = lazy(() => import("../components/WeatherMap.jsx"));

// Standard US AQI Category Classifier
function getAqiCategory(aqi) {
  if (aqi === undefined || aqi === null) {
    return { label: "Unavailable", color: "text-slate-400", bg: "bg-slate-800", border: "border-slate-700" };
  }
  if (aqi <= 50) {
    return {
      label: "Good",
      color: "text-emerald-400",
      bg: "bg-emerald-950/40",
      border: "border-emerald-600/50",
      desc: "Air quality is considered satisfactory, and air pollution poses little or no risk.",
    };
  }
  if (aqi <= 100) {
    return {
      label: "Moderate",
      color: "text-amber-400",
      bg: "bg-amber-950/40",
      border: "border-amber-600/50",
      desc: "Air quality is acceptable; however, some sensitive people may experience minor respiratory discomfort.",
    };
  }
  if (aqi <= 150) {
    return {
      label: "Unhealthy for Sensitive Groups",
      color: "text-orange-400",
      bg: "bg-orange-950/40",
      border: "border-orange-600/50",
      desc: "Members of sensitive groups may experience health effects. The general public is less likely to be affected.",
    };
  }
  if (aqi <= 200) {
    return {
      label: "Unhealthy",
      color: "text-rose-400",
      bg: "bg-rose-950/40",
      border: "border-rose-600/50",
      desc: "Everyone may begin to experience health effects; members of sensitive groups may experience more serious health effects.",
    };
  }
  if (aqi <= 300) {
    return {
      label: "Very Unhealthy",
      color: "text-purple-400",
      bg: "bg-purple-950/40",
      border: "border-purple-600/50",
      desc: "Health alert: The risk of health effects is increased for everyone.",
    };
  }
  return {
    label: "Hazardous",
    color: "text-red-500",
    bg: "bg-red-950/50",
    border: "border-red-600/60",
    desc: "Health warning of emergency conditions: The entire population is more likely to be affected.",
  };
}

export default function AirQualityPage() {
  const { city, airQualityData, weatherData, isOffline, loading, error, retryWeather } = useWeatherContext();

  const current = airQualityData?.current;
  const hourly = airQualityData?.hourly;
  const aqiValue = current?.us_aqi ?? current?.european_aqi ?? null;
  const aqiCategory = getAqiCategory(aqiValue);

  const pm25 = current?.pm2_5;
  const pm10 = current?.pm10;
  const ozone = current?.ozone;
  const no2 = current?.nitrogen_dioxide;
  const so2 = current?.sulphur_dioxide;
  const co = current?.carbon_monoxide;
  const uvIndex = current?.uv_index ?? weatherData?.current?.uv_index ?? 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
            <span>🍃</span>
            <span>Air Quality & Environmental Health</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Real-time pollutant concentrations and agro-respiratory advisories for {city.name}
            {isOffline && " · Offline Cache"}
          </p>
        </div>

        {isOffline && (
          <span className="text-xs bg-amber-950/80 border border-amber-600/60 text-amber-300 font-bold px-3 py-1.5 rounded-xl self-start sm:self-auto">
            💾 Offline Mode — using last cached air quality
          </span>
        )}
      </div>

      {!current && (
        <div className="glass-card p-8 text-center text-slate-300 space-y-3">
          {loading ? (
            <>
              <p className="text-lg">🍃 Loading Air Quality data for {city.name}…</p>
              <p className="text-xs text-slate-400">
                Data sourced from Open-Meteo European &amp; US Environmental APIs.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-bold text-amber-300">
                ⚠️ Air Quality data unavailable for {city.name}
              </p>
              <p className="text-xs text-slate-400">
                {error || "Unable to reach Open-Meteo Air Quality feed and no cached AQI snapshot exists."}
              </p>
              <button type="button" onClick={retryWeather} className="btn-secondary text-xs px-4 py-1.5">
                🔄 Retry
              </button>
            </>
          )}
        </div>
      )}

      {current && (
        <>
          {/* Main AQI Banner Card */}
          <div
            className={`border rounded-3xl p-6 sm:p-8 backdrop-blur-md shadow-2xl relative overflow-hidden ${aqiCategory.border} ${aqiCategory.bg}`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                  Air Quality Index (AQI)
                </span>
                <div className="flex items-baseline gap-3">
                  <span className={`text-6xl sm:text-7xl font-black ${aqiCategory.color}`}>
                    {aqiValue ?? "—"}
                  </span>
                  <div>
                    <p className={`text-xl font-extrabold ${aqiCategory.color}`}>
                      {aqiCategory.label}
                    </p>
                    <p className="text-xs text-slate-300 max-w-lg mt-0.5 leading-relaxed">
                      {aqiCategory.desc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Visual Meter Band */}
              <div className="w-full md:w-64 bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-semibold block mb-2">AQI Scale</span>
                <div className="h-3 w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 via-orange-500 to-rose-600 relative">
                  {aqiValue !== null && (
                    <div
                      className="absolute -top-1 w-5 h-5 bg-white border-2 border-slate-950 rounded-full shadow-md transform -translate-x-1/2"
                      style={{
                        left: `${Math.min(100, Math.max(0, (aqiValue / 300) * 100))}%`,
                      }}
                      title={`Current AQI: ${aqiValue}`}
                    />
                  )}
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 mt-1.5 font-bold">
                  <span className="text-emerald-400">0 (Good)</span>
                  <span className="text-amber-400">100</span>
                  <span className="text-rose-400">300+ (Haz)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Health & Agricultural Action Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* General Health Advice */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">🏃</span>
                  <h3 className="font-bold text-white text-sm">Outdoor Exercise & Work</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {aqiValue == null
                    ? "AQI sensor reading is currently unavailable for this location."
                    : aqiValue > 150
                    ? "Air quality is unhealthy. Avoid heavy outdoor exertion and limit peak-hour agricultural labor."
                    : aqiValue > 100
                    ? "Moderate pollution. Sensitive groups should reduce prolonged outdoor labor."
                    : "Air quality is good. Safe for outdoor cardio, running, and all normal field activities."}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] font-semibold text-amber-300">
                Advice:{" "}
                {aqiValue == null
                  ? "Data unavailable"
                  : aqiValue > 150
                  ? "Stay indoors when possible"
                  : "Normal outdoor activity"}
              </div>
            </div>

            {/* Mask Recommendation */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">😷</span>
                  <h3 className="font-bold text-white text-sm">Respiratory Mask Advisory</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {pm25 == null && aqiValue == null
                    ? "Particulate matter (PM2.5) reading is currently unavailable."
                    : (pm25 ?? 0) > 50 || (aqiValue ?? 0) > 150
                    ? "PM2.5 particles are elevated. N95 or KN95 respirators strongly advised for all outdoor workers."
                    : (pm25 ?? 0) > 30
                    ? "Sensitive individuals (asthma, elderly, children) should wear a protective mask."
                    : "Low particulate matter. Masks are not required for general air quality."}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] font-semibold text-amber-300">
                PM2.5 Status: {pm25 ?? "N/A"} µg/m³
              </div>
            </div>

            {/* Solar UV Advice */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">☀️</span>
                  <h3 className="font-bold text-white text-sm">Solar Radiation & UV Protection</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {uvIndex >= 8
                    ? "Very high UV index. Use SPF 30+ sunscreen, wear wide-brimmed hats, and seek shade between 11 AM - 3 PM."
                    : uvIndex >= 5
                    ? "Moderate UV index. Sun protection advised for extended field work."
                    : "Low UV exposure. No special sun precautions required today."}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] font-semibold text-amber-300">
                UV Index: {uvIndex} / 12
              </div>
            </div>
          </div>

          {/* Grid of Pollutant Metrics */}
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white mb-3 flex items-center gap-2">
              <span>🔬</span>
              <span>Detailed Atmospheric Pollutants</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* PM2.5 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">PM2.5</span>
                <p className="text-2xl font-black text-rose-400 my-1">
                  {pm25 ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Fine respirable particulates</p>
              </div>

              {/* PM10 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">PM10</span>
                <p className="text-2xl font-black text-amber-400 my-1">
                  {pm10 ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Coarse dust & pollen particles</p>
              </div>

              {/* Ozone O3 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">Ozone (O₃)</span>
                <p className="text-2xl font-black text-sky-400 my-1">
                  {ozone ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Ground-level photochemical</p>
              </div>

              {/* Nitrogen Dioxide NO2 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">Nitrogen Dioxide (NO₂)</span>
                <p className="text-2xl font-black text-purple-400 my-1">
                  {no2 ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Vehicle & industrial exhaust</p>
              </div>

              {/* Sulphur Dioxide SO2 */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">Sulphur Dioxide (SO₂)</span>
                <p className="text-2xl font-black text-emerald-400 my-1">
                  {so2 ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Combustion byproduct</p>
              </div>

              {/* Carbon Monoxide CO */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs text-slate-400 font-medium">Carbon Monoxide (CO)</span>
                <p className="text-2xl font-black text-slate-200 my-1">
                  {co ?? "—"} <span className="text-xs font-normal text-slate-400">µg/m³</span>
                </p>
                <p className="text-[10px] text-slate-500">Incomplete fuel combustion</p>
              </div>
            </div>
          </div>

          {/* Live Weather & Air Quality Map */}
          <Suspense fallback={<CardSkeleton />}>
            <WeatherMap
              city={{
                name: city.name,
                country: city.country,
                lat: city.latitude,
                lon: city.longitude,
              }}
            />
          </Suspense>

          {/* Air Quality Trend Chart */}
          {hourly && <AirQualityChart hourly={hourly} />}
        </>
      )}
    </div>
  );
}
