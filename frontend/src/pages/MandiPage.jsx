import React, { useEffect, useState } from "react";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import { CardSkeleton } from "../components/Skeleton.jsx";

export default function MandiPage() {
  const { city } = useWeatherContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/mandi")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city.name]);

  if (loading) return <CardSkeleton />;

  if (error) {
    return (
      <div role="alert" className="glass-card p-6 border border-rose-500/40 text-rose-300 text-sm">
        Failed to load Mandi reference prices: {error}
      </div>
    );
  }

  const tel = data?.telemetry72h || {};

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            <span className="aurora-text">Mandi Bhav &amp; Harvest Advisory</span>
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: "var(--muted)" }}>
            Sample reference crop price ranges paired with 72-hour harvest &amp; transit weather guidance for {city.name}.
          </p>
        </div>
        <span className="text-[11px] font-bold px-3 py-1.5 rounded-full border border-amber-500/50 bg-amber-950/30 text-amber-300">
          Sample Reference Data (Not Live Market Feed)
        </span>
      </div>

      {/* Reference Disclaimer Banner */}
      <div role="note" className="rounded-2xl border border-amber-500/40 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
        {data?.notice}
      </div>

      {/* 72-Hour Harvest & Transit Weather Summary */}
      <div className="glass-card p-5 space-y-3">
        <h2 className="text-base font-extrabold text-white">72-Hour Harvest &amp; Mandi Transit Outlook</h2>
        <p className="text-xs sm:text-sm text-emerald-300 font-semibold">{tel.harvestAdvice}</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="glass-metric">
            <span className="text-[11px] block" style={{ color: "var(--muted)" }}>72h Rain</span>
            <strong className="text-base text-sky-400">{tel.rain72hMm ?? 0} mm</strong>
          </div>
          <div className="glass-metric">
            <span className="text-[11px] block" style={{ color: "var(--muted)" }}>Humidity</span>
            <strong className="text-base text-amber-400">{tel.humidityPct ?? "N/A"}%</strong>
          </div>
          <div className="glass-metric">
            <span className="text-[11px] block" style={{ color: "var(--muted)" }}>Wind Speed</span>
            <strong className="text-base text-slate-200">{tel.windKmh ?? "N/A"} km/h</strong>
          </div>
        </div>
      </div>

      {/* Crop Reference Price Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data?.crops || []).map((item) => (
          <div key={item.crop} className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                {item.crop} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>({item.hindi})</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-amber-300">
                Reference
              </span>
            </div>
            <p className="text-xl font-black text-emerald-400">
              ₹{item.minPrice} – ₹{item.maxPrice}
            </p>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              {item.unit} · Safe storage: {item.moistureLimit}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
