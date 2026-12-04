import React, { useMemo, useState } from "react";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import { CROPS, computeAgroAdvisory } from "../utils/agroRules.js";
import { getSessionId } from "../utils/session.js";
import { formatTemp } from "../utils/weatherCodes.js";

export default function AgroAdvisoryCard({ forecast }) {
  const { selectedCrop, setSelectedCrop, city, language, units } = useWeatherContext();
  const [aiRewrite, setAiRewrite] = useState(null);
  const [rewriting, setRewriting] = useState(false);

  const advisory = useMemo(
    () => computeAgroAdvisory({ forecast, cropId: selectedCrop }),
    [forecast, selectedCrop]
  );

  const activeCropObj = CROPS.find((c) => c.id === selectedCrop) || CROPS[0];

  const handleFriendlyRewrite = async () => {
    setRewriting(true);
    setAiRewrite(null);
    try {
      const prompt = `Rewrite this deterministic farm advisory for ${activeCropObj.label} in ${city?.name || "your area"} into 2 short friendly sentences without changing any numbers: Spray: ${advisory.sprayWindow.label}. Irrigation: ${advisory.irrigation}. Harvest: ${advisory.harvest}. Crop tip: ${advisory.cropNote}`;
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": getSessionId(),
        },
        body: JSON.stringify({ city, forecast, question: prompt, language }),
      });
      const data = await res.json();
      setAiRewrite(res.ok ? data.answer : advisory.cropNote);
    } catch {
      setAiRewrite(advisory.cropNote);
    } finally {
      setRewriting(false);
    }
  };

  return (
    <section aria-label="Agro Advisory" className="glass-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
            <span aria-hidden="true">🚜</span>
            <span>Smart Agro Advisory</span>
          </h3>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Rule-based spray window, irrigation & soil telemetry tailored to your crop.
          </p>
        </div>

        {/* Crop Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="crop-select" className="text-xs font-bold" style={{ color: "var(--muted)" }}>
            Crop:
          </label>
          <select
            id="crop-select"
            value={selectedCrop}
            onChange={(e) => {
              setSelectedCrop(e.target.value);
              setAiRewrite(null);
            }}
            className="input py-1.5 px-3 text-xs font-bold w-auto min-h-[40px]"
          >
            {CROPS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Advisory Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-metric space-y-1">
          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
            <span aria-hidden="true">🧴</span> Spray Window (48h)
          </span>
          <p className="text-sm font-extrabold">{advisory.sprayWindow.label}</p>
          <p className="text-xs" style={{ color: "var(--muted)" }}>{advisory.sprayWindow.reason}</p>
        </div>

        <div className="glass-metric space-y-1">
          <span className="text-xs font-bold text-sky-400 flex items-center gap-1">
            <span aria-hidden="true">💧</span> Irrigation Hint
          </span>
          <p className="text-xs font-semibold leading-relaxed">{advisory.irrigation}</p>
          <p className="text-xs" style={{ color: "var(--muted)" }}>ET₀: {advisory.et0Today} mm/day</p>
        </div>

        <div className="glass-metric space-y-1">
          <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
            <span aria-hidden="true">🌱</span> Soil (0–7 cm)
          </span>
          <p className="text-sm font-extrabold">
            {advisory.soilTemp !== null ? `${formatTemp(advisory.soilTemp, units.temp)}°${units.temp}` : "—"} ·{" "}
            {advisory.soilMoisturePct !== null ? `${advisory.soilMoisturePct}% moisture` : "—"}
          </p>
          <p className="text-xs" style={{ color: "var(--muted)" }}>Open-Meteo root-zone estimate</p>
        </div>

        <div className="glass-metric space-y-1">
          <span className="text-xs font-bold text-emerald-300 flex items-center gap-1">
            <span aria-hidden="true">🌾</span> Harvest & Field Work
          </span>
          <p className="text-xs font-semibold leading-relaxed">{advisory.harvest}</p>
        </div>
      </div>

      {/* Crop-Specific Summary + Optional AI Friendly Rewrite */}
      <div className="glass-metric flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm leading-relaxed">
          <strong className="text-amber-300">{activeCropObj.emoji} {activeCropObj.label}: </strong>
          {aiRewrite || advisory.cropNote}
        </p>
        <button
          type="button"
          onClick={handleFriendlyRewrite}
          disabled={rewriting}
          className="btn-secondary text-xs whitespace-nowrap min-h-[40px]"
        >
          {rewriting ? "Writing…" : "✨ Friendly AI Tip"}
        </button>
      </div>
    </section>
  );
}
