import React, { useMemo } from "react";
import { Link } from "react-router-dom";

export function classifyAqi(aqi) {
  if (aqi === null || aqi === undefined || Number.isNaN(Number(aqi))) {
    return { label: "Unavailable", color: "text-slate-300", badge: "bg-white/10 text-slate-200", icon: "ℹ️" };
  }
  const val = Number(aqi);
  if (val <= 50) return { label: "Good", color: "text-emerald-400", badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40", icon: "✅" };
  if (val <= 100) return { label: "Moderate", color: "text-amber-300", badge: "bg-amber-500/20 text-amber-300 border-amber-500/40", icon: "⚠️" };
  if (val <= 150) return { label: "Unhealthy (Sensitive)", color: "text-orange-400", badge: "bg-orange-500/20 text-orange-300 border-orange-500/40", icon: "🔶" };
  if (val <= 200) return { label: "Unhealthy", color: "text-rose-400", badge: "bg-rose-500/20 text-rose-300 border-rose-500/40", icon: "😷" };
  if (val <= 300) return { label: "Very Unhealthy", color: "text-purple-400", badge: "bg-purple-500/20 text-purple-300 border-purple-500/40", icon: "🚨" };
  return { label: "Hazardous", color: "text-red-400", badge: "bg-red-600/25 text-red-200 border-red-500/60", icon: "☠️" };
}

export default function AirQualityCard({ airQualityData }) {
  const current = airQualityData?.current;
  const hourly = airQualityData?.hourly;
  const aqiVal = current?.us_aqi ?? current?.european_aqi ?? null;
  const cat = classifyAqi(aqiVal);

  // 24h AQI mini-trend & "best hour to go outside"
  const { trendPoints, bestHour } = useMemo(() => {
    const times = hourly?.time?.slice(0, 24) || [];
    const aqis = hourly?.us_aqi?.slice(0, 24) || [];
    if (!times.length || !aqis.length) return { trendPoints: [], bestHour: null };

    let minVal = Infinity;
    let minTime = null;
    const pts = [];
    for (let i = 0; i < times.length; i++) {
      const v = aqis[i] ?? 999;
      if (v < minVal) {
        minVal = v;
        minTime = times[i]?.slice(11, 16);
      }
      if (i % 3 === 0) pts.push({ t: times[i]?.slice(11, 16), v });
    }
    return { trendPoints: pts, bestHour: minTime ? `${minTime} (AQI ${minVal})` : null };
  }, [hourly]);

  const pollutants = [
    { name: "PM2.5", val: current?.pm2_5, warn: 35, color: "text-rose-400" },
    { name: "PM10", val: current?.pm10, warn: 100, color: "text-amber-300" },
    { name: "O₃", val: current?.ozone, warn: 120, color: "text-sky-300" },
    { name: "NO₂", val: current?.nitrogen_dioxide, warn: 80, color: "text-purple-300" },
    { name: "CO", val: current?.carbon_monoxide, warn: 2000, color: "text-emerald-300" },
  ].filter((p) => p.val !== undefined && p.val !== null);

  const markerPct = aqiVal !== null ? Math.min(100, Math.max(0, (aqiVal / 300) * 100)) : 0;

  return (
    <section aria-label="Air Quality and Health" className="glass-card p-5 h-full flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <span aria-hidden="true">🍃</span>
            <span>Air Quality & Health</span>
          </h3>
          <Link to="/air-quality" className="text-xs text-emerald-400 hover:underline font-bold">
            Full AQI →
          </Link>
        </div>

        {current ? (
          <>
            {/* AQI Number + Category + Horizontal Scale Bar */}
            <div className="glass-metric space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                    US AQI
                  </span>
                  <div className={`text-4xl font-black leading-none mt-0.5 ${cat.color}`}>
                    {aqiVal ?? "—"}
                  </div>
                </div>
                <span className={`text-xs font-extrabold px-2.5 py-1 rounded-full border flex items-center gap-1 ${cat.badge}`}>
                  <span aria-hidden="true">{cat.icon}</span>
                  <span>{cat.label}</span>
                </span>
              </div>

              <div
                className="relative h-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 via-orange-500 to-red-600"
                role="img"
                aria-label={`AQI scale bar showing ${aqiVal} (${cat.label})`}
              >
                <div
                  className="absolute -top-1 w-4 h-4 rounded-full bg-white border-2 border-slate-950 shadow transform -translate-x-1/2"
                  style={{ left: `${markerPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-semibold" style={{ color: "var(--muted)" }}>
                <span>0 Good</span>
                <span>100 Mod</span>
                <span>200 Unhealthy</span>
                <span>300+ Haz</span>
              </div>
            </div>

            {/* Aligned Pollutant Mini-Table */}
            {pollutants.length > 0 && (
              <div className="glass-metric p-3">
                <div className="grid grid-cols-3 text-[11px] font-bold pb-1 border-b" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
                  <span>Pollutant</span>
                  <span className="text-right">Value</span>
                  <span className="text-right">Unit</span>
                </div>
                <div className="divide-y divide-white/5 text-xs">
                  {pollutants.map((p) => (
                    <div key={p.name} className="grid grid-cols-3 py-1 items-center">
                      <span className="font-bold">{p.name}</span>
                      <span className={`text-right font-extrabold ${p.val > p.warn ? p.color : ""}`}>
                        {Math.round(p.val)}
                      </span>
                      <span className="text-right text-[11px]" style={{ color: "var(--muted)" }}>µg/m³</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Group-Specific Health Advice */}
            <div className="glass-metric space-y-1.5 text-xs">
              <p>
                <span aria-hidden="true">👶</span> <strong>Sensitive Groups:</strong>{" "}
                {aqiVal > 100 ? "Limit outdoor time; keep inhalers handy." : "Safe for normal outdoor play."}
              </p>
              <p>
                <span aria-hidden="true">🧑‍🌾</span> <strong>Field Workers:</strong>{" "}
                {aqiVal > 150 ? "Wear an N95 mask and take indoor breaks." : "Safe for regular field work."}
              </p>
              <p>
                <span aria-hidden="true">🏃</span> <strong>General Public:</strong>{" "}
                {aqiVal > 150 ? "Avoid heavy outdoor exercise." : "Good conditions for outdoor activity."}
              </p>
              {bestHour && (
                <p className="pt-1 border-t text-emerald-400 font-bold" style={{ borderColor: "var(--border)" }}>
                  ⏰ Best hour outside: {bestHour}
                </p>
              )}
            </div>

            {/* 24h AQI Mini Trend Bars */}
            {trendPoints.length > 0 && (
              <div className="flex items-end justify-between gap-1 h-9 px-1" aria-label="24-hour AQI mini trend">
                {trendPoints.map((pt) => {
                  const h = Math.min(100, Math.max(15, (pt.v / 300) * 100));
                  const barColor = pt.v > 200 ? "bg-red-500" : pt.v > 150 ? "bg-orange-500" : pt.v > 100 ? "bg-amber-400" : "bg-emerald-400";
                  return (
                    <div key={pt.t} className="flex-1 flex flex-col items-center gap-0.5" title={`${pt.t}: AQI ${pt.v}`}>
                      <div className={`w-full rounded-t ${barColor}`} style={{ height: `${h * 0.28}px` }} />
                      <span className="text-[9px]" style={{ color: "var(--muted)" }}>{pt.t.slice(0, 2)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs" style={{ color: "var(--muted)" }}>Air quality data loading or offline.</p>
        )}
      </div>

      {/* Equal-size Action Buttons (no dead space below) */}
      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
        <Link
          to="/history"
          className="btn-secondary min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold text-center"
        >
          <span aria-hidden="true">📊</span>
          <span>6-month trends</span>
        </Link>
        <Link
          to="/alerts"
          className="btn-secondary min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold text-center"
        >
          <span aria-hidden="true">⚠️</span>
          <span>India alerts</span>
        </Link>
      </div>
    </section>
  );
}
