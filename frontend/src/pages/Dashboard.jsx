import React, { useState, useRef, useEffect, useMemo, Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import CitySearch from "../components/CitySearch.jsx";
import WeatherCard from "../components/WeatherCard.jsx";
import AirQualityCard from "../components/AirQualityCard.jsx";
import AgroAdvisoryCard from "../components/AgroAdvisoryCard.jsx";
import AgroPestWidget from "../components/AgroPestWidget.jsx";
import { CardSkeleton } from "../components/Skeleton.jsx";
import { BentoGrid } from "../components/ui/MagicPrimitives.jsx";
import { formatRelativeTime } from "../utils/weatherCodes.js";
import { getSessionId } from "../utils/session.js";

const HourlyStrip = lazy(() => import("../components/HourlyStrip.jsx"));
const WeeklyForecastList = lazy(() => import("../components/WeeklyForecastList.jsx"));
const WeatherMap = lazy(() => import("../components/WeatherMap.jsx"));
const HourlyTemperatureChart = lazy(() =>
  import("../components/Charts/WeatherCharts.jsx").then((m) => ({ default: m.HourlyTemperatureChart }))
);
const HourlyHumidityChart = lazy(() =>
  import("../components/Charts/WeatherCharts.jsx").then((m) => ({ default: m.HourlyHumidityChart }))
);
const WeeklyRainfallChart = lazy(() =>
  import("../components/Charts/WeatherCharts.jsx").then((m) => ({ default: m.WeeklyRainfallChart }))
);

export default function Dashboard() {
  const {
    city,
    weatherData,
    airQualityData,
    alerts,
    loading,
    error,
    isOffline,
    lastUpdated,
    retryWeather,
    language,
    langMeta,
    selectedCrop,
    t,
  } = useWeatherContext();

  const [quickQuestion, setQuickQuestion] = useState("");
  const [quickAnswer, setQuickAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [listeningAi, setListeningAi] = useState(false);
  const aiRecRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = langMeta?.speechLocale || "en-IN";
      rec.onstart = () => setListeningAi(true);
      rec.onresult = (e) => {
        setQuickQuestion(e.results[0][0].transcript);
        setListeningAi(false);
      };
      rec.onerror = () => setListeningAi(false);
      rec.onend = () => setListeningAi(false);
      aiRecRef.current = rec;
    }
    return () => {
      if (aiRecRef.current) aiRecRef.current.abort();
    };
  }, [langMeta?.speechLocale]);

  const toggleQuickMic = async () => {
    if (!aiRecRef.current) return;
    if (listeningAi) {
      aiRecRef.current.stop();
      return;
    }
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch {
        return;
      }
    }
    try {
      aiRecRef.current.start();
    } catch {}
  };

  const handleQuickAsk = async (e) => {
    e.preventDefault();
    if (!quickQuestion.trim()) return;

    setAsking(true);
    setQuickAnswer(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": getSessionId(),
        },
        body: JSON.stringify({
          city,
          forecast: weatherData,
          airQuality: airQualityData,
          alerts,
          question: quickQuestion.trim(),
          language,
          crop: selectedCrop,
        }),
      });
      const data = await res.json();
      setQuickAnswer(data.answer || data.error);
    } catch {
      setQuickAnswer("Failed to reach local AI. Make sure Ollama is running ('ollama serve').");
    } finally {
      setAsking(false);
    }
  };

  // Real alerts (severity > low/green) for top warning banner
  const realAlerts = useMemo(
    () => (alerts || []).filter((a) => a.severity !== "low" && a.severity !== "green"),
    [alerts]
  );
  const topAlert = realAlerts[0];
  const ageInfo = formatRelativeTime(lastUpdated);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Hero (keeps weather card visible above the fold) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight aurora-text">
            {t("heroTitle")}
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            Live weather, air quality and farm advice for {city.name}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          {isOffline ? (
            <div
              role="status"
              title={ageInfo.exact}
              className="text-xs font-bold px-3 py-1.5 rounded-xl border border-amber-500/50 bg-amber-950/60 text-amber-300"
            >
              💾 Offline · {ageInfo.relative}
            </div>
          ) : (
            <div
              role="status"
              className="text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 inline-flex items-center gap-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <span>Live · {city.name}</span>
            </div>
          )}
        </div>
      </div>

      {/* Quick-Action Navigation Pills */}
      <div className="flex items-center gap-2 flex-wrap text-xs">
        <Link
          to="/forecast"
          className="glass-card px-3 py-1.5 font-semibold hover:border-amber-400/50 transition-all hover:-translate-y-0.5"
        >
          📅 7-Day Forecast &rarr;
        </Link>
        <Link
          to="/history"
          className="glass-card px-3 py-1.5 font-semibold hover:border-emerald-400/50 transition-all hover:-translate-y-0.5"
        >
          🌿 Spray &amp; 6M Trends &rarr;
        </Link>
        <Link
          to="/alerts?tab=disasters"
          className="glass-card px-3 py-1.5 font-semibold hover:border-sky-400/50 transition-all hover:-translate-y-0.5"
        >
          🌍 Disasters &amp; Flood &rarr;
        </Link>
        <Link
          to="/assistant"
          className="glass-card px-3 py-1.5 font-semibold hover:border-amber-400/50 transition-all hover:-translate-y-0.5"
        >
          🤖 Ask AI Advisory &rarr;
        </Link>
      </div>

      {/* Top Active Alert Banner (only shown when city has a real warning) */}
      {topAlert && (
        <div
          role="alert"
          className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm ${
            topAlert.severity === "severe"
              ? "border-red-500/60 bg-red-950/45 text-red-100"
              : topAlert.severity === "high"
              ? "border-orange-500/55 bg-orange-950/40 text-orange-100"
              : "border-amber-500/50 bg-amber-950/35 text-amber-100"
          }`}
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true">
              {topAlert.severity === "severe" ? "🚨" : topAlert.severity === "high" ? "🔶" : "⚠️"}
            </span>
            <span>
              <strong>{topAlert.title}:</strong> {topAlert.message}
            </span>
          </div>
          <Link
            to="/alerts?tab=city"
            className="font-bold underline whitespace-nowrap hover:text-white self-end sm:self-auto"
          >
            View details →
          </Link>
        </div>
      )}

      <CitySearch />

      {/* Loading Skeletons */}
      {loading && !weatherData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}

      {/* Friendly Error State with Retry */}
      {error && !weatherData && (
        <div role="alert" className="glass-card border-rose-500/50 bg-rose-950/35 p-6 text-center space-y-3">
          <p className="text-base font-bold text-rose-200">⚠️ No weather data for {city.name}</p>
          <p className="text-xs sm:text-sm" style={{ color: "var(--muted)" }}>{error}</p>
          <button type="button" onClick={retryWeather} className="btn-3d-shimmer text-xs px-5">
            🔄 Retry
          </button>
        </div>
      )}

      {weatherData && (
        <>
          {/* Bento Row 1: WeatherCard (8 cols) + Upgraded AirQualityCard (4 cols) */}
          <BentoGrid>
            <div className="md:col-span-6 lg:col-span-8">
              <WeatherCard
                forecast={weatherData}
                city={city}
                isOffline={isOffline}
                lastUpdated={lastUpdated}
                airQualityData={airQualityData}
              />
            </div>

            <div className="md:col-span-6 lg:col-span-4">
              <AirQualityCard airQualityData={airQualityData} />
            </div>
          </BentoGrid>

          {/* 24-Hour Hourly Strip (lazy-loaded) */}
          <Suspense fallback={<CardSkeleton />}>
            <HourlyStrip hourly={weatherData?.hourly} daily={weatherData?.daily} />
          </Suspense>

          {/* Agro Advisory Card (Crop selector, Spray window, Irrigation, Soil, Harvest) */}
          <AgroAdvisoryCard forecast={weatherData} />

          {/* Quick AI Advisory Bar */}
          <div className="border-beam shadow-xl">
            <div className="glass-card rounded-[23px] p-5">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl" aria-hidden="true">🤖</span>
                  <span className="font-extrabold text-sm sm:text-base">
                    Ask WeatherGPT Assistant
                  </span>
                </div>
                <Link
                  to="/assistant"
                  className="text-xs font-bold text-amber-400 hover:underline flex items-center gap-1"
                >
                  <span>Full Voice & 11-Language Chat</span>
                  <span>→</span>
                </Link>
              </div>

              <form onSubmit={handleQuickAsk} className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex gap-2 flex-1">
                  <button
                    type="button"
                    onClick={toggleQuickMic}
                    aria-label={listeningAi ? "Stop listening" : "Speak question"}
                    title={listeningAi ? "Listening..." : "Speak question (Microphone)"}
                    className={`min-w-[44px] min-h-[44px] px-3 rounded-xl text-sm font-bold border transition-colors ${
                      listeningAi
                        ? "bg-rose-600 text-white border-rose-400 animate-pulse"
                        : "btn-secondary"
                    }`}
                  >
                    {listeningAi ? "🛑" : "🎙️"}
                  </button>
                  <input
                    type="text"
                    aria-label="Ask WeatherGPT a question"
                    placeholder={
                      listeningAi
                        ? "Listening… speak your question"
                        : t("askPlaceholder")
                    }
                    value={quickQuestion}
                    onChange={(e) => setQuickQuestion(e.target.value)}
                    className="input flex-1 text-xs sm:text-sm min-h-[44px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={asking}
                  className="btn-3d-shimmer min-h-[44px] text-xs sm:text-sm px-6 whitespace-nowrap disabled:opacity-50"
                >
                  {asking ? "…" : t("askAiBtn")}
                </button>
              </form>

              {quickAnswer && (
                <div className="mt-3 glass-metric text-xs sm:text-sm leading-relaxed">
                  <strong className="text-amber-400">WeatherGPT: </strong>
                  {quickAnswer}
                </div>
              )}
            </div>
          </div>

          {/* 7-Day Forecast Rows (lazy-loaded) */}
          <Suspense fallback={<CardSkeleton />}>
            <WeeklyForecastList daily={weatherData?.daily} />
          </Suspense>

          {/* Agro Pest & Disease Bioshield */}
          <AgroPestWidget forecast={weatherData} />

          {/* Compact Live Weather & Air Quality Map */}
          <Suspense fallback={<CardSkeleton />}>
            <WeatherMap
              compact
              city={{
                name: city.name,
                country: city.country,
                lat: city.latitude,
                lon: city.longitude,
              }}
            />
          </Suspense>

          {/* Lazy-Loaded Charts Bento Grid */}
          <Suspense fallback={<CardSkeleton />}>
            <BentoGrid>
              <div className="md:col-span-6 lg:col-span-6">
                <HourlyTemperatureChart hourly={weatherData?.hourly} dayIndex={0} />
              </div>
              <div className="md:col-span-6 lg:col-span-6">
                <WeeklyRainfallChart daily={weatherData?.daily} />
              </div>
              <div className="md:col-span-6 lg:col-span-12">
                <HourlyHumidityChart hourly={weatherData?.hourly} dayIndex={0} />
              </div>
            </BentoGrid>
          </Suspense>
        </>
      )}
    </div>
  );
}
