import { useState, useEffect } from "react";
import CitySearch from "../components/CitySearch.jsx";
import ForecastCard from "../components/ForecastCard.jsx";
import { TemperatureChart, RainfallChart, WindChart, HumidityChart } from "../components/Charts/WeatherCharts.jsx";
import { CardSkeleton, ErrorBox } from "../components/Skeleton.jsx";
import { useWeather } from "../hooks/useWeather.js";
import { useSensor } from "../hooks/useSensor.js";
import { getWeatherInfo, formatDate, formatTime } from "../utils/weatherCodes.js";

const DEFAULT_CITY = { name: "Delhi", admin1: "Delhi", lat: 28.61, lon: 77.23 };

export default function Forecast() {
  const [city, setCity] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_city");
      return saved ? JSON.parse(saved) : DEFAULT_CITY;
    } catch {
      return DEFAULT_CITY;
    }
  });

  const [days, setDays] = useState(7);
  const [selectedDay, setSelectedDay] = useState(0);
  const [activeChart, setActiveChart] = useState("all");
  const [locating, setLocating] = useState(false);
  const [aiBrief, setAiBrief] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const { weather, loading, error, fetchWeather } = useWeather();
  const { latest: sensor } = useSensor();

  useEffect(() => {
    fetchWeather(city.lat, city.lon, days);
    setSelectedDay(0);
    setAiBrief(null);
    try {
      localStorage.setItem("weathergpt_city", JSON.stringify(city));
    } catch {
      // ignore storage error
    }
  }, [city, days, fetchWeather]);

  const hourly = weather?.forecast?.hourly;
  const daily = weather?.forecast?.daily;

  // Selected day data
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

  // Agro & Safety Advisories
  const spraySafe = windM < 20 && rainSum < 2 && rainProb < 40;
  const irrigationAdvice =
    rainSum >= 5
      ? "Skip irrigation: Sufficient rainfall expected to replenish soil."
      : rainSum > 0
      ? "Light showers expected: Check soil moisture before irrigating."
      : maxT >= 34
      ? "Dry & warm: Schedule irrigation in early morning or evening to prevent evaporation."
      : "Standard irrigation schedule recommended.";

  const heatAdvice =
    maxT >= 40
      ? "Extreme Heat: Suspend strenuous field work between 12 PM - 4 PM."
      : maxT >= 36
      ? "High Temperature: Ensure hydration and shade for workers and livestock."
      : "Comfortable thermal conditions for outdoor activities.";

  // Slice hourly sequence for the selected day
  const hourlyStart = dayIndex * 24;
  const hourlySlice = hourly?.time ? hourly.time.slice(hourlyStart, hourlyStart + 24) : [];

  // GPS Location Tracking
  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let cityName = "My Location";
        let admin1 = "";
        try {
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          if (res.ok) {
            const data = await res.json();
            cityName = data.locality || data.city || data.principalSubdivision || "My Location";
            admin1 = data.principalSubdivision || "";
          }
        } catch {
          // fallback
        }
        setCity({
          name: cityName,
          admin1,
          lat: latitude,
          lon: longitude,
          timezone: "auto",
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        alert("Location access denied or unavailable.");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }

  // AI Briefing Generator
  async function generateAiBriefing() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: `Give a concise 3-bullet forecast briefing for ${days} days in ${city.name}. Highlight rain risk, temperature trends, and practical agro/travel advice.`,
          city: city.name,
          lat: city.lat,
          lon: city.lon,
        }),
      });
      const data = await res.json();
      setAiBrief(res.ok ? data.answer : `Notice: ${data.error}`);
    } catch (e) {
      setAiBrief(`Error connecting to AI: ${e.message}`);
    } finally {
      setAiLoading(false);
    }
  }

  const totalRain = daily?.precipitation_sum ? daily.precipitation_sum.reduce((a, b) => a + (b || 0), 0).toFixed(1) : 0;
  const highestTemp = daily?.temperature_2m_max ? Math.max(...daily.temperature_2m_max).toFixed(1) : 0;
  const lowestTemp = daily?.temperature_2m_min ? Math.min(...daily.temperature_2m_min).toFixed(1) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Location Tracking */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-2">
            <span>📅 Weather Forecast & Agro Outlook</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Viewing forecast for: <span className="text-blue-300 font-semibold">{city.name}</span>
            {city.admin1 && <span>, {city.admin1}</span>}
            <span className="text-slate-500 ml-2">({city.lat.toFixed(2)}°, {city.lon.toFixed(2)}°)</span>
          </p>
        </div>

        <button
          onClick={handleUseMyLocation}
          disabled={locating}
          className="btn-secondary self-start md:self-auto flex items-center gap-2 border border-emerald-600/40 text-emerald-300 hover:bg-emerald-950/40"
        >
          <span>{locating ? "📡" : "📍"}</span>
          <span>{locating ? "Detecting GPS…" : "Track My Location"}</span>
        </button>
      </div>

      {/* City Search Bar */}
      <CitySearch onSelectCity={setCity} />

      {/* Range Filter Buttons, AI Trigger & Trends */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[3, 7, 16].map((d) => (
            <button
              key={d}
              className={d === days ? "btn-primary shadow-lg shadow-blue-600/30" : "btn-secondary"}
              onClick={() => setDays(d)}
            >
              {d}-Day Forecast
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={generateAiBriefing}
            disabled={aiLoading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-1.5 px-3 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-md"
          >
            <span>{aiLoading ? "⏳" : "✨"}</span>
            <span>{aiLoading ? "Analyzing…" : "Generate AI Brief"}</span>
          </button>

          {daily && (
            <div className="hidden sm:flex items-center gap-2 text-xs bg-slate-800/80 border border-slate-700 px-3 py-1.5 rounded-xl text-slate-300">
              <span>🌧 Total Rain: <strong className="text-blue-300">{totalRain} mm</strong></span>
              <span>•</span>
              <span>🌡 Peak: <strong className="text-orange-300">{highestTemp}°C</strong></span>
            </div>
          )}
        </div>
      </div>

      {/* AI Forecast Briefing Panel */}
      {aiBrief && (
        <div className="card bg-indigo-950/30 border-indigo-700/50 p-4 animate-fadeIn">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
              <span>🤖</span> <span>AI Weather Intelligence Briefing</span>
            </span>
            <button onClick={() => setAiBrief(null)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
          </div>
          <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">{aiBrief}</p>
        </div>
      )}

      {loading && <CardSkeleton />}
      {error && <ErrorBox message={error} />}

      {weather && !loading && daily && (
        <>
          {/* Daily Outlook Cards Carousel */}
          <ForecastCard
            daily={daily}
            selectedDayIndex={selectedDay}
            onSelectDay={(idx) => setSelectedDay(idx)}
          />

          {/* Deep-Dive Day Analysis Card */}
          <div className="card bg-gradient-to-br from-slate-800 via-slate-850 to-slate-900 border-blue-500/30 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-700/80 gap-3">
              <div>
                <span className="text-xs uppercase tracking-wider text-blue-400 font-semibold">
                  Detailed Day Analysis {dayIndex === 0 && "(Today)"}
                </span>
                <h2 className="text-2xl font-bold text-white mt-0.5">
                  {formatDate(selectedDate)}
                </h2>
              </div>
              <div className="flex items-center gap-3 bg-slate-700/40 px-4 py-2 rounded-2xl border border-slate-600/40">
                <span className="text-3xl">{wInfo.emoji}</span>
                <div>
                  <p className="font-semibold text-white leading-tight">{wInfo.label}</p>
                  <p className="text-xs text-slate-400">High: {maxT}°C · Low: {minT}°C</p>
                </div>
              </div>
            </div>

            {/* Metric Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
              <div className="bg-slate-750/60 p-3 rounded-xl border border-slate-700/50">
                <p className="text-xs text-slate-400">Rainfall</p>
                <p className="text-lg font-bold text-blue-300">{rainSum} mm</p>
                <p className="text-xs text-slate-500">{rainProb}% chance</p>
              </div>

              <div className="bg-slate-750/60 p-3 rounded-xl border border-slate-700/50">
                <p className="text-xs text-slate-400">Max Wind</p>
                <p className="text-lg font-bold text-slate-200">{windM} km/h</p>
                <p className="text-xs text-slate-500">{windM > 35 ? "Gusty" : "Gentle/Moderate"}</p>
              </div>

              <div className="bg-slate-750/60 p-3 rounded-xl border border-slate-700/50">
                <p className="text-xs text-slate-400">UV Index</p>
                <p className="text-lg font-bold text-yellow-400">{uvM ?? "—"} / 11</p>
                <p className="text-xs text-slate-500">{uvM >= 8 ? "Very High" : uvM >= 6 ? "High" : "Moderate/Low"}</p>
              </div>

              <div className="bg-slate-750/60 p-3 rounded-xl border border-slate-700/50">
                <p className="text-xs text-slate-400">Sun Timings</p>
                <p className="text-xs font-semibold text-orange-300 mt-1">🌅 {formatTime(sunrise)}</p>
                <p className="text-xs font-semibold text-orange-400 mt-0.5">🌇 {formatTime(sunset)}</p>
              </div>
            </div>

            {/* Agro Advisories for Selected Day */}
            <div className="mt-4 pt-4 border-t border-slate-700/80">
              <h3 className="text-sm font-semibold text-slate-300 mb-2.5 flex items-center gap-1.5">
                <span>🌾</span> <span>Smart Agro & Outdoor Advisories for this Day:</span>
              </h3>
              <div className="grid gap-2.5 md:grid-cols-3 text-xs">
                <div className={`p-3 rounded-xl border ${spraySafe ? "bg-emerald-950/20 border-emerald-800/60 text-emerald-200" : "bg-amber-950/20 border-amber-800/60 text-amber-200"}`}>
                  <p className="font-semibold mb-1">🌿 Pesticide / Foliar Spray</p>
                  <p>{spraySafe ? "Safe to spray crops. Low wind and minimal precipitation risk." : "Caution: Wind or rain may wash away chemical spray."}</p>
                </div>

                <div className="p-3 rounded-xl border bg-blue-950/20 border-blue-800/60 text-blue-200">
                  <p className="font-semibold mb-1">💧 Irrigation Guidance</p>
                  <p>{irrigationAdvice}</p>
                </div>

                <div className="p-3 rounded-xl border bg-slate-700/30 border-slate-600/50 text-slate-300">
                  <p className="font-semibold mb-1">☀️ Outdoor Work & Safety</p>
                  <p>{heatAdvice}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Chart Section with View Toggles */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">📊 Forecast Charts</h2>
              <div className="flex gap-1.5 text-xs">
                {["all", "temp", "rain", "wind", "humidity"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveChart(tab)}
                    className={`px-3 py-1 rounded-lg capitalize transition-colors ${
                      activeChart === tab ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {(activeChart === "all" || activeChart === "temp") && (
                <TemperatureChart hourly={hourly} sensor={sensor} dayIndex={dayIndex} />
              )}
              {(activeChart === "all" || activeChart === "rain") && (
                <RainfallChart daily={daily} />
              )}
              {(activeChart === "all" || activeChart === "wind") && (
                <WindChart hourly={hourly} dayIndex={dayIndex} />
              )}
              {(activeChart === "all" || activeChart === "humidity") && (
                <HumidityChart hourly={hourly} dayIndex={dayIndex} />
              )}
            </div>
          </div>

          {/* Hourly Breakdown Table for Selected Day */}
          {hourly && hourlySlice.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">
                  🕐 Hourly Timeline ({formatDate(selectedDate)})
                </h2>
                <span className="text-xs text-slate-400">24-hour sequence</span>
              </div>
              <table className="w-full text-sm text-slate-300 min-w-[620px]">
                <thead>
                  <tr className="text-slate-500 text-xs uppercase border-b border-slate-700 text-center">
                    <th className="pb-2 text-left pl-2">Time</th>
                    <th className="pb-2">Temp</th>
                    <th className="pb-2">Rain Prob</th>
                    <th className="pb-2">Rain</th>
                    <th className="pb-2">Humidity</th>
                    <th className="pb-2">Wind</th>
                    <th className="pb-2 text-right pr-2">Condition</th>
                  </tr>
                </thead>
                <tbody>
                  {hourlySlice.map((time, idx) => {
                    const globalIdx = hourlyStart + idx;
                    const code = hourly.weather_code[globalIdx];
                    const info = getWeatherInfo(code);
                    const prob = hourly.precipitation_probability[globalIdx] ?? 0;
                    return (
                      <tr key={time} className="border-b border-slate-800/80 hover:bg-slate-700/30 text-center">
                        <td className="py-2.5 text-left pl-2 text-blue-300 font-medium">
                          {time.slice(11, 16)}
                        </td>
                        <td className="py-2.5 font-semibold text-white">
                          {hourly.temperature_2m[globalIdx]}°C
                        </td>
                        <td className="py-2.5 text-indigo-300">
                          <span className={`px-2 py-0.5 rounded-full ${prob > 50 ? "bg-indigo-900/60 font-semibold" : ""}`}>
                            {prob}%
                          </span>
                        </td>
                        <td className="py-2.5 text-blue-300">
                          {hourly.precipitation[globalIdx] > 0 ? `${hourly.precipitation[globalIdx]} mm` : "—"}
                        </td>
                        <td className="py-2.5 text-slate-300">
                          {hourly.relative_humidity_2m[globalIdx]}%
                        </td>
                        <td className="py-2.5 text-slate-300">
                          {hourly.wind_speed_10m[globalIdx]} km/h
                        </td>
                        <td className="py-2.5 text-right pr-2 text-slate-200">
                          <span className="mr-1">{info.emoji}</span>
                          <span className="text-xs">{info.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Location Map View */}
          <div className="card">
            <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <span>🗺️ Geographical Radar & Map View</span>
              <span className="text-xs font-normal text-slate-400">({city.lat.toFixed(4)}, {city.lon.toFixed(4)})</span>
            </h2>
            <div className="rounded-xl overflow-hidden border border-slate-700 h-[280px]">
              <iframe
                title="OpenStreetMap location"
                width="100%"
                height="100%"
                frameBorder="0"
                scrolling="no"
                marginHeight="0"
                marginWidth="0"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${city.lon - 0.08}%2C${city.lat - 0.08}%2C${city.lon + 0.08}%2C${city.lat + 0.08}&layer=mapnik&marker=${city.lat}%2C${city.lon}`}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
