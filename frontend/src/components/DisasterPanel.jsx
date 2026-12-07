import React, { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../utils/cn.js";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Flame,
  Info,
  Mountain,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ThermometerSun,
  Volume2,
  Square,
  Waves,
  Wind,
  X,
} from "lucide-react";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import {
  SEVERITY_META,
  filterAndSortDisasters,
  formatRelativeAndIst,
  getWhatToDo,
  inferHazardType,
  splitDistricts,
} from "../utils/disasterRelevance.js";

const HAZARD_ICONS = {
  rain: CloudRain,
  fire: Flame,
  avalanche: Mountain,
  earthquake: Activity,
  tsunami: Waves,
  flood: Waves,
  cyclone: Wind,
  heat: ThermometerSun,
  other: AlertTriangle,
};

const SEVERITY_ICONS = {
  severe: ShieldAlert,
  high: AlertOctagon,
  moderate: AlertTriangle,
  low: CheckCircle2,
};

function FloodSparkline({ daily = [], dangerThreshold = 500 }) {
  const valid = (daily || []).filter((d) => d.discharge != null);
  if (valid.length < 2) return null;

  const width = 220;
  const height = 46;
  const padX = 6;
  const padY = 6;

  const values = valid.map((d) => d.discharge);
  const maxVal = Math.max(...values, dangerThreshold * 1.1, 1);
  const minVal = 0;
  const range = maxVal - minVal || 1;

  const points = valid.map((d, i) => {
    const x = padX + (i / (valid.length - 1)) * (width - padX * 2);
    const y = height - padY - ((d.discharge - minVal) / range) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const thresholdY =
    height - padY - ((dangerThreshold - minVal) / range) * (height - padY * 2);

  return (
    <div className="w-full sm:w-56 shrink-0">
      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
        <span>7-Day Discharge</span>
        <span className="text-rose-400 font-semibold">Danger: {dangerThreshold} m³/s</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-11 overflow-visible"
        role="img"
        aria-label="7-day river discharge sparkline with danger threshold marker"
      >
        <line
          x1={padX}
          y1={thresholdY}
          x2={width - padX}
          y2={thresholdY}
          stroke="#f43f5e"
          strokeDasharray="3 3"
          strokeWidth="1.2"
        />
        <path
          d={linePath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((p, idx) => (
          <circle
            key={p.date || idx}
            cx={p.x}
            cy={p.y}
            r="2.4"
            fill={p.discharge >= dangerThreshold ? "#f43f5e" : "#38bdf8"}
          >
            <title>{`${p.date}: ${p.discharge} m³/s`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

export default function DisasterPanel({ city }) {
  const { language, t } = useWeatherContext();
  const [section, setSection] = useState("local");
  const [hazardFilter, setHazardFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("relevance");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [showDisclaimerInfo, setShowDisclaimerInfo] = useState(false);
  const [expandedCards, setExpandedCards] = useState({});
  const [speakingId, setSpeakingId] = useState(null);
  const [selectedDisaster, setSelectedDisaster] = useState(null);

  const {
    data,
    isFetching: loading,
    error: queryError,
    refetch: loadDisasters,
  } = useQuery({
    queryKey: ["disasters", city?.latitude, city?.longitude, city?.name, city?.admin1],
    enabled: Boolean(city?.latitude && city?.longitude),
    refetchInterval: autoRefresh ? 5 * 60 * 1000 : false,
    queryFn: async () => {
      const params = new URLSearchParams({
        lat: String(city.latitude),
        lon: String(city.longitude),
        radiusKm: "300",
        city: city.name || "",
        state: city.admin1 || "",
      });
      const res = await fetch(`/api/disasters?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  });
  const error = queryError?.message || null;

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  useEffect(() => {
    if (!selectedDisaster) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setSelectedDisaster(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDisaster]);

  const toggleSpeak = (item) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (speakingId === item.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = `${item.title}. ${item.message || ""} ${getWhatToDo(item)}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === "hi" ? "hi-IN" : "en-IN";
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(item.id);
    window.speechSynthesis.speak(utter);
  };

  const localItems = data?.nearby || [];
  const indiaItems = data?.indiaAlerts || [];
  const worldItems = data?.worldwide || [];
  const flood = data?.flood;

  const rawList =
    section === "india" ? indiaItems : section === "worldwide" ? worldItems : localItems;

  const displayedList = useMemo(
    () => filterAndSortDisasters(rawList, { hazardFilter, severityFilter, sortBy }),
    [rawList, hazardFilter, severityFilter, sortBy]
  );

  const failedSources = useMemo(() => {
    if (!data?.sources) return [];
    return Object.entries(data.sources)
      .filter(([, v]) => v && v.ok === false)
      .map(([k]) => k.toUpperCase());
  }, [data?.sources]);

  const lastChecked = formatRelativeAndIst(data?.last_updated);

  return (
    <div className="space-y-4">
      {/* Slim 1-line Disclaimer + Dial 112 */}
      <div className="glass-card px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="font-medium">
            Automated awareness only — follow official{" "}
            <a
              href="https://ndma.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 underline hover:text-sky-300 font-semibold"
            >
              NDMA
            </a>
            ,{" "}
            <a
              href="https://mausam.imd.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 underline hover:text-sky-300 font-semibold"
            >
              IMD
            </a>{" "}
            &amp;{" "}
            <a
              href="https://incois.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 underline hover:text-sky-300 font-semibold"
            >
              INCOIS
            </a>{" "}
            warnings.
          </span>
          <button
            type="button"
            onClick={() => setShowDisclaimerInfo((v) => !v)}
            aria-label="Toggle full disclaimer"
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 shrink-0"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

        <a
          href="tel:112"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shrink-0 transition-colors"
        >
          <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Dial 112</span>
        </a>
      </div>

      {showDisclaimerInfo && (
        <div className="glass-card px-4 py-2.5 text-xs text-slate-300">
          {data?.disclaimer ||
            "Automated awareness from USGS, NDMA SACHET, and Open-Meteo Flood API — NOT an official warning."}
        </div>
      )}

      {/* Per-Source Error Banner (non-blocking) */}
      {failedSources.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200"
        >
          Partial feed notice: {failedSources.join(", ")} feed temporarily unavailable. Showing available/cached data.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
          Could not refresh disaster feeds: {error}
        </div>
      )}

      {/* River Discharge / Flood Card with 7-Day Sparkline */}
      {flood && (
        <div className="glass-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-sky-500">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Waves className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-bold">
                River Discharge &amp; Flood Status ({city?.name})
              </h3>
              <span
                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                  (SEVERITY_META[flood.severity] || SEVERITY_META.low).badge
                }`}
              >
                {(SEVERITY_META[flood.severity] || SEVERITY_META.low).label}
              </span>
            </div>
            <p className="text-xs text-slate-300">{flood.summary}</p>
            {flood.available && (
              <p className="text-[11px] text-slate-400">
                Today: <strong className="text-sky-300">{flood.todayDischarge ?? "—"} m³/s</strong> · 7-Day Peak:{" "}
                <strong className="text-amber-300">{flood.maxDischarge ?? "—"} m³/s</strong>
              </p>
            )}
          </div>
          {flood.available && <FloodSparkline daily={flood.daily} dangerThreshold={500} />}
        </div>
      )}

      {/* Single View Switcher + Refresh / Auto-Refresh */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 glass-card p-1 rounded-xl" role="tablist">
          {[
            { id: "local", label: `Local (${localItems.length})` },
            { id: "india", label: `India (${indiaItems.length})` },
            { id: "worldwide", label: `Worldwide (${worldItems.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={section === tab.id}
              onClick={() => setSection(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                section === tab.id
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-slate-400" title={lastChecked.ist}>
            Updated {lastChecked.relative}
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded accent-amber-500"
            />
            <span>Auto (5m)</span>
          </label>
          <button
            type="button"
            onClick={() => loadDisasters()}
            disabled={loading}
            className="btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Chips + Sort Dropdown */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "earthquake", "rain", "flood", "fire", "avalanche", "tsunami"].map((hz) => (
            <button
              key={hz}
              type="button"
              onClick={() => setHazardFilter(hz)}
              className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold capitalize transition-colors ${
                hazardFilter === hz
                  ? "bg-sky-600 text-white border-sky-400"
                  : "border-white/15 text-slate-300 hover:border-white/30"
              }`}
            >
              {hz === "all" ? "All Hazards" : hz}
            </button>
          ))}
          {["all", "severe", "high", "moderate"].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold capitalize transition-colors ${
                severityFilter === sev
                  ? "bg-amber-500 text-slate-950 border-amber-400"
                  : "border-white/15 text-slate-300 hover:border-white/30"
              }`}
            >
              {sev === "all" ? "All Severities" : sev}
            </button>
          ))}
        </div>

        <select
          aria-label="Sort alerts"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="bg-slate-900 text-slate-100 border border-white/15 rounded-xl px-2.5 py-1 text-xs"
        >
          <option value="relevance">Sort: Relevance</option>
          <option value="distance">Sort: Distance</option>
          <option value="severity">Sort: Severity</option>
          <option value="newest">Sort: Newest</option>
        </select>
      </div>

      {/* Skeleton Loader */}
      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card p-4 h-36 animate-pulse space-y-3">
              <div className="h-4 w-2/3 bg-white/10 rounded" />
              <div className="h-3 w-1/2 bg-white/10 rounded" />
              <div className="h-3 w-full bg-white/10 rounded" />
            </div>
          ))}
        </div>
      ) : displayedList.length === 0 ? (
        <div className="glass-card p-6 text-center text-sm text-emerald-300">
          No active alerts for {section === "local" ? city?.name || "your area" : section}. Last checked{" "}
          <span title={lastChecked.ist}>{lastChecked.relative}</span>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedList.map((item) => {
            const sevMeta = SEVERITY_META[item.severity] || SEVERITY_META.moderate;
            const hz = inferHazardType(item);
            const HazardIcon = HAZARD_ICONS[hz] || AlertTriangle;
            const SevIcon = SEVERITY_ICONS[item.severity] || AlertTriangle;
            const timeInfo = formatRelativeAndIst(item.time);
            const distInfo = splitDistricts(item.area, item.districts, 3);
            const isExpanded = Boolean(expandedCards[item.id]);
            const sourceLabel = item.source === "NDMA SACHET" ? "NDMA details →" : "USGS details →";

            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDisaster(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedDisaster(item);
                  }
                }}
                className={cn(
                  "glass-card p-4 space-y-2.5 border border-white/10 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none",
                  sevMeta.borderLeft
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <HazardIcon className="w-4 h-4 mt-0.5 text-sky-400 shrink-0" aria-hidden="true" />
                    <h4 className="text-sm font-bold leading-snug">{item.title}</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.affectsUserArea && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-900 text-sky-100 border border-sky-400/60">
                        Affects your area
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${sevMeta.badge}`}
                    >
                      <SevIcon className="w-3 h-3" aria-hidden="true" />
                      <span>{sevMeta.label}</span>
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                  {item.magnitude != null && <span>M{item.magnitude}</span>}
                  {item.distanceKm != null && <span>{item.distanceKm} km away</span>}
                  {item.depthKm != null && <span>Depth {item.depthKm} km</span>}
                  <span title={timeInfo.ist} className="underline decoration-dotted">
                    {timeInfo.relative}
                  </span>
                </div>

                {distInfo.visible.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    {(isExpanded ? [...distInfo.visible, ...distInfo.hidden] : distInfo.visible).map((d) => (
                      <span key={d} className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200">
                        {d}
                      </span>
                    ))}
                    {distInfo.extraCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedCards((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                        }}
                        className="px-2 py-0.5 rounded-md bg-sky-900/70 text-sky-100 font-semibold"
                      >
                        {isExpanded ? "Show less" : `+${distInfo.extraCount} more`}
                      </button>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong className="text-amber-300">What to do: </strong>
                  {getWhatToDo(item)}
                </p>

                <div className="flex items-center justify-between pt-1.5 text-[11px] border-t border-white/10">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSpeak(item);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 font-semibold"
                  >
                    {speakingId === item.id ? (
                      <Square className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{speakingId === item.id ? "Stop" : t("listenBtn")}</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-400 font-medium">Click for details</span>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-sky-400 font-bold hover:underline"
                      >
                        {sourceLabel}
                      </a>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Disaster Detail Modal */}
      <AnimatePresence>
        {selectedDisaster && (() => {
          const sevMeta = SEVERITY_META[selectedDisaster.severity] || SEVERITY_META.moderate;
          const hz = inferHazardType(selectedDisaster);
          const HazardIcon = HAZARD_ICONS[hz] || AlertTriangle;
          const SevIcon = SEVERITY_ICONS[selectedDisaster.severity] || AlertTriangle;
          const timeInfo = formatRelativeAndIst(selectedDisaster.time);
          const allDistricts = splitDistricts(selectedDisaster.area, selectedDisaster.districts, 100);
          const fullDescription =
            selectedDisaster.message ||
            (selectedDisaster.place
              ? `Recorded ${selectedDisaster.type === "tsunami" ? "tsunami-flagged seismic event" : "earthquake"} near ${selectedDisaster.place}.`
              : "Automated hazard advisory from official feed.");

          return (
            <motion.div
              key="disaster-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-label={`Details for ${selectedDisaster.title}`}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
              onClick={() => setSelectedDisaster(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.18 }}
                className={cn(
                  "glass-card liquid-chrome border border-white/15 max-w-2xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl",
                  sevMeta.borderLeft
                )}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <HazardIcon className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                      <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                        {selectedDisaster.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${sevMeta.badge}`}
                      >
                        <SevIcon className="w-3 h-3" aria-hidden="true" />
                        <span>{sevMeta.label}</span>
                      </span>
                      {selectedDisaster.affectsUserArea && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-900 text-sky-100 border border-sky-400/60">
                          Affects your area
                        </span>
                      )}
                      <span className="text-slate-400">Source: {selectedDisaster.source}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDisaster(null)}
                    aria-label="Close disaster details"
                    className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Full Description */}
                <div className="glass-metric p-4 space-y-1.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Event Description
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                    {fullDescription}
                  </p>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                  <div className="glass-metric p-2.5">
                    <span className="text-[10px] text-slate-400 block">Time (IST)</span>
                    <strong className="text-slate-100">{timeInfo.relative}</strong>
                    <span className="text-[10px] text-slate-400 block mt-0.5">{timeInfo.ist}</span>
                  </div>
                  <div className="glass-metric p-2.5">
                    <span className="text-[10px] text-slate-400 block">Distance</span>
                    <strong className="text-sky-300">
                      {selectedDisaster.distanceKm != null ? `${selectedDisaster.distanceKm} km` : "Regional"}
                    </strong>
                  </div>
                  {selectedDisaster.magnitude != null && (
                    <div className="glass-metric p-2.5">
                      <span className="text-[10px] text-slate-400 block">Magnitude / Depth</span>
                      <strong className="text-amber-300">
                        M{selectedDisaster.magnitude} · {selectedDisaster.depthKm ?? "N/A"} km
                      </strong>
                    </div>
                  )}
                  {selectedDisaster.latitude != null && selectedDisaster.longitude != null && (
                    <div className="glass-metric p-2.5">
                      <span className="text-[10px] text-slate-400 block">Coordinates</span>
                      <strong className="text-slate-100">
                        {Number(selectedDisaster.latitude).toFixed(2)}°, {Number(selectedDisaster.longitude).toFixed(2)}°
                      </strong>
                    </div>
                  )}
                </div>

                {/* All Affected Districts */}
                {allDistricts.visible.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-300">Affected Areas / Districts</h4>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {allDistricts.visible.map((d) => (
                        <span key={d} className="px-2.5 py-0.5 rounded-md bg-white/10 text-slate-200">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actionable Guidance */}
                <div className="glass-metric p-4 space-y-1.5 text-xs leading-relaxed">
                  <p className="text-slate-100">
                    <strong className="text-amber-300">What to do: </strong>
                    {getWhatToDo(selectedDisaster)}
                  </p>
                  {selectedDisaster.advice && (
                    <p className="text-slate-300">{selectedDisaster.advice}</p>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSpeak(selectedDisaster)}
                      className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                    >
                      {speakingId === selectedDisaster.id ? (
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{speakingId === selectedDisaster.id ? "Stop" : t("listenBtn")}</span>
                    </button>
                    <a
                      href="tel:112"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs"
                    >
                      <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Dial 112</span>
                    </a>
                  </div>

                  {selectedDisaster.url && (
                    <a
                      href={selectedDisaster.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-3d-shimmer text-xs px-4 py-1.5"
                    >
                      {selectedDisaster.source === "NDMA SACHET" ? "Open NDMA SACHET →" : "Open USGS Event →"}
                    </a>
                  )}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
