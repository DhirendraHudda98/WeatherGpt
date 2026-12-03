import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import AlertCard from "../components/AlertCard.jsx";
import CitySearch from "../components/CitySearch.jsx";
import { CardSkeleton } from "../components/Skeleton.jsx";

const MiniSparkline = lazy(() => import("../components/MiniSparkline.jsx"));
const IndiaAlertMap = lazy(() => import("../components/IndiaAlertMap.jsx"));
const DisasterPanel = lazy(() => import("../components/DisasterPanel.jsx"));

const SEVERITY_RANK = { severe: 0, high: 1, orange: 1, moderate: 2, medium: 2, yellow: 2, low: 3, green: 3 };

const SEVERITY_STYLES = {
  severe: {
    border: "border-red-500/60",
    bg: "bg-red-950/35",
    badge: "bg-red-900/85 text-red-100 border-red-400/60",
    dot: "bg-red-500",
    icon: "🚨",
    label: "SEVERE",
  },
  high: {
    border: "border-orange-500/55",
    bg: "bg-orange-950/30",
    badge: "bg-orange-900/80 text-orange-100 border-orange-400/50",
    dot: "bg-orange-500",
    icon: "🔶",
    label: "HIGH",
  },
  moderate: {
    border: "border-amber-500/45",
    bg: "bg-amber-950/25",
    badge: "bg-amber-900/75 text-amber-100 border-amber-400/50",
    dot: "bg-amber-400",
    icon: "⚠️",
    label: "MODERATE",
  },
  medium: {
    border: "border-amber-500/45",
    bg: "bg-amber-950/25",
    badge: "bg-amber-900/75 text-amber-100 border-amber-400/50",
    dot: "bg-amber-400",
    icon: "⚠️",
    label: "MODERATE",
  },
  low: {
    border: "border-emerald-500/35",
    bg: "bg-emerald-950/20",
    badge: "bg-emerald-900/75 text-emerald-100 border-emerald-400/45",
    dot: "bg-emerald-400",
    icon: "✅",
    label: "SAFE",
  },
};

export function isRealAlert(alert) {
  return Boolean(alert && alert.severity && alert.severity !== "low" && alert.severity !== "green");
}

export function formatCacheAge(isoString) {
  if (!isoString) {
    return { relative: "Updated recently", exact: "Unknown timestamp", hours: 0, tier: "fresh" };
  }
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) {
    return { relative: "Updated recently", exact: String(isoString), hours: 0, tier: "fresh" };
  }
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  const hours = diffMs / 3600000;

  let relative = "Updated just now";
  if (mins >= 1 && mins < 60) relative = `Updated ${mins}m ago`;
  else if (hours >= 1 && hours < 24) relative = `Updated ${Math.floor(hours)}h ago`;
  else if (hours >= 24) relative = `Updated ${Math.floor(hours / 24)}d ago`;

  let tier = "fresh";
  if (hours >= 6) tier = "stale";
  else if (hours >= 3) tier = "aging";

  return {
    relative,
    exact: new Date(ts).toLocaleString(),
    hours,
    tier,
  };
}

export default function AlertsPage() {
  const { alerts, city, selectCity, isOffline, lastUpdated } = useWeatherContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Synced with URL query params (default to selected city's alerts)
  const tabParam = searchParams.get("tab");
  const activeTab = tabParam === "india" ? "india" : tabParam === "disasters" ? "disasters" : "city";
  const regionFilter = searchParams.get("region") || "All";
  const severityFilter = searchParams.get("severity") || "All";
  const searchQuery = searchParams.get("q") || "";
  const onlyAlerts = searchParams.get("onlyAlerts") === "1";
  const viewMode = searchParams.get("view") === "map" ? "map" : "grid";

  const updateParam = useCallback(
    (key, value, defaultVal) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!value || value === defaultVal || value === false) {
            next.delete(key);
          } else {
            next.set(key, value === true ? "1" : String(value));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const [indiaData, setIndiaData] = useState(null);
  const [loadingIndia, setLoadingIndia] = useState(true);
  const [indiaError, setIndiaError] = useState(null);
  const [selectedHub, setSelectedHub] = useState(null);
  const [safeExpanded, setSafeExpanded] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [indiaSort, setIndiaSort] = useState("severity");
  const [thresholdsOpen, setThresholdsOpen] = useState(false);

  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );

  const loadIndiaAlerts = useCallback(() => {
    let active = true;
    setLoadingIndia(true);
    setIndiaError(null);
    fetch("/api/india-alerts")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load Whole-India alerts");
        return data;
      })
      .then((data) => {
        if (active && data.regions) setIndiaData(data);
      })
      .catch((err) => {
        if (active) setIndiaError(err.message);
      })
      .finally(() => {
        if (active) setLoadingIndia(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return loadIndiaAlerts();
  }, [loadIndiaAlerts]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(loadIndiaAlerts, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [autoRefresh, loadIndiaAlerts]);

  // Close modal with Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setSelectedHub(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const enableAlertsNotification = async () => {
    if (typeof Notification === "undefined") {
      setNotifStatus("unsupported");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === "granted") {
      const topAlert = alerts?.[0];
      new Notification(`WeatherGPT Alert — ${city.name}`, {
        body: topAlert ? `${topAlert.title}: ${topAlert.message}` : "Live weather monitoring active.",
      });
    }
  };

  const handleInspectCity = (hub, targetRoute = "/") => {
    selectCity({
      name: hub.name,
      admin1: hub.state,
      country: "India",
      latitude: hub.latitude,
      longitude: hub.longitude,
      timezone: "Asia/Kolkata",
    });
    setSelectedHub(null);
    navigate(targetRoute);
  };

  const buildShareText = (hub) => {
    const st = SEVERITY_STYLES[hub.topSeverity] || SEVERITY_STYLES.low;
    const al = hub.topAlert;
    return [
      `${st.icon} ${st.label} | ${al?.title || "Weather Status"}`,
      `${hub.name}, ${hub.state} (${hub.region} India)`,
      `Temp: ${hub.temp ?? "—"}°C | Rain: ${hub.rainToday ?? 0} mm | Wind: ${hub.wind ?? "—"} km/h`,
      `Details: ${al?.message || "Conditions normal"}`,
      al?.action ? `Action: ${al.action}` : "",
      `Source: Based on Open-Meteo forecast (not an official IMD warning)`,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const handleShareHub = async (hub, method = "native") => {
    const text = buildShareText(hub);
    if (method === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      return;
    }
    if (method === "native" && navigator.share) {
      try {
        await navigator.share({ title: `WeatherGPT Alert — ${hub.name}`, text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {}
  };

  // Phase 1.1: Count only real alerts (severity > green/low)
  const sortedCityAlerts = useMemo(() => {
    return [...(alerts || [])].sort(
      (a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9)
    );
  }, [alerts]);

  const realCityAlertsCount = useMemo(
    () => sortedCityAlerts.filter(isRealAlert).length,
    [sortedCityAlerts]
  );

  // Region alert counts (cities with real alerts in each region)
  const regionAlertCounts = useMemo(() => {
    const counts = { All: 0, North: 0, West: 0, Central: 0, East: 0, Northeast: 0, South: 0 };
    (indiaData?.regions || []).forEach((hub) => {
      if (hub.topSeverity !== "low" && hub.topSeverity !== "green") {
        counts.All += 1;
        if (counts[hub.region] !== undefined) counts[hub.region] += 1;
      }
    });
    return counts;
  }, [indiaData]);

  // Phase 2.1: Sort by severity then alphabetically + apply filters
  const filteredRegions = useMemo(() => {
    if (!indiaData?.regions) return [];
    const q = searchQuery.trim().toLowerCase();

    return [...indiaData.regions]
      .filter((r) => {
        const matchesRegion = regionFilter === "All" || r.region === regionFilter;
        const normSev = r.topSeverity === "medium" ? "moderate" : r.topSeverity;
        const matchesSeverity = severityFilter === "All" || normSev === severityFilter;
        const matchesSearch =
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.state.toLowerCase().includes(q) ||
          r.region.toLowerCase().includes(q);
        const matchesOnlyAlerts = !onlyAlerts || (normSev !== "low" && normSev !== "green");
        return matchesRegion && matchesSeverity && matchesSearch && matchesOnlyAlerts;
      })
      .sort((a, b) => {
        if (indiaSort === "name") return a.name.localeCompare(b.name);
        if (indiaSort === "state") return a.state.localeCompare(b.state) || a.name.localeCompare(b.name);
        const diff = (SEVERITY_RANK[a.topSeverity] ?? 9) - (SEVERITY_RANK[b.topSeverity] ?? 9);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      });
  }, [indiaData, regionFilter, severityFilter, searchQuery, onlyAlerts, indiaSort]);

  const alertRegions = useMemo(
    () => filteredRegions.filter((r) => r.topSeverity !== "low" && r.topSeverity !== "green"),
    [filteredRegions]
  );
  const safeRegions = useMemo(
    () => filteredRegions.filter((r) => r.topSeverity === "low" || r.topSeverity === "green"),
    [filteredRegions]
  );

  // Cache age & staleness calculation
  const effectiveUpdatedIso = indiaData?.last_updated || indiaData?.fetchedAt || lastUpdated;
  const ageInfo = formatCacheAge(effectiveUpdatedIso);
  const ageColorClass =
    ageInfo.tier === "stale"
      ? "text-rose-300 border-rose-500/50 bg-rose-950/50"
      : ageInfo.tier === "aging"
      ? "text-amber-300 border-amber-500/50 bg-amber-950/50"
      : "text-slate-200 border-white/15 bg-white/5";

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <span aria-hidden="true">⚠️</span>
            <span className="aurora-text">Whole-India &amp; City Weather Alerts</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Pan-India hazard monitor across 18 agro-climatic hubs + {city.name} real-time alerts.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            title={`Exact timestamp: ${ageInfo.exact}`}
            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border ${ageColorClass}`}
          >
            🕒 {isOffline || indiaData?.offline ? `Cached · ${ageInfo.relative}` : ageInfo.relative}
          </span>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-amber-500 rounded"
            />
            <span>Auto (5m)</span>
          </label>

          <button
            type="button"
            onClick={enableAlertsNotification}
            aria-label="Enable browser push notifications for severe weather alerts"
            className="btn-secondary text-xs text-amber-300 font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none"
          >
            {notifStatus === "granted" ? "🔔 Alerts Enabled" : "🔔 Enable Push Alerts"}
          </button>
        </div>
      </div>

      {/* Stale Data Warning (> 6h old) */}
      {ageInfo.tier === "stale" && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/60 bg-rose-950/40 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-center justify-between flex-wrap gap-2"
        >
          <span>
            ⚠️ <strong>Stale data warning:</strong> Cached weather data is over 6 hours old ({ageInfo.exact}). Reconnect to internet to refresh.
          </span>
          <button
            type="button"
            onClick={loadIndiaAlerts}
            className="btn-secondary text-xs py-1 px-3 border-rose-400/50 text-rose-100"
          >
            🔄 Refresh
          </button>
        </div>
      )}

      {/* Tabs + Grid/Map Toggle */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1.5 glass-card p-1 rounded-2xl" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === "india"}
            onClick={() => updateParam("tab", "india", "city")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
              activeTab === "india"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-300 hover:text-white"
            }`}
          >
            🇮🇳 Whole India Monitor ({regionAlertCounts.All} {regionAlertCounts.All === 1 ? "alert" : "alerts"})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "city"}
            onClick={() => updateParam("tab", "city", "city")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
              activeTab === "city"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-300 hover:text-white"
            }`}
          >
            📍 {city.name} Alerts ({realCityAlertsCount})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "disasters"}
            onClick={() => updateParam("tab", "disasters", "city")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
              activeTab === "disasters"
                ? "bg-amber-500 text-slate-950 shadow-md"
                : "text-slate-300 hover:text-white"
            }`}
          >
            🌍 Disasters &amp; Flood
          </button>
        </div>

        {activeTab === "india" && (
          <div className="flex items-center gap-1 glass-card p-1 rounded-xl" role="group" aria-label="View Mode">
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              onClick={() => updateParam("view", "grid", "grid")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
                viewMode === "grid" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              ▦ Grid
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "map"}
              onClick={() => updateParam("view", "map", "grid")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
                viewMode === "map" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              🗺️ Map
            </button>
          </div>
        )}
      </div>

      {/* ── TAB 1: WHOLE-INDIA ALERT BOARD ──────────────────────────────────── */}
      {activeTab === "india" && (
        <div className="space-y-5">
          {/* National Summary Filter Cards */}
          {indiaData?.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {[
                { key: "severe", label: "RED (Severe)", icon: "🚨", count: indiaData.summary.severe, desc: "Thunderstorm / Flood / Gale", border: "border-red-500/45 hover:border-red-400", ring: "ring-red-500", text: "text-red-200" },
                { key: "high", label: "ORANGE (High)", icon: "🔶", count: indiaData.summary.high, desc: "Heat / Frost / Heavy Rain", border: "border-orange-500/45 hover:border-orange-400", ring: "ring-orange-500", text: "text-orange-200" },
                { key: "moderate", label: "YELLOW (Moderate)", icon: "⚠️", count: indiaData.summary.moderate, desc: "Fog / Dry-Spell / Humidity", border: "border-amber-500/45 hover:border-amber-400", ring: "ring-amber-400", text: "text-amber-200" },
                { key: "low", label: "GREEN (Safe)", icon: "✅", count: indiaData.summary.low, desc: "Normal Farming Conditions", border: "border-emerald-500/45 hover:border-emerald-400", ring: "ring-emerald-400", text: "text-emerald-200" },
              ].map((card) => {
                const isActive = severityFilter === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`Filter by ${card.label}: ${card.count} cities`}
                    onClick={() => updateParam("severity", isActive ? "All" : card.key, "All")}
                    className={`glass-card p-4 text-left transition-all focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${card.border} ${
                      isActive ? `ring-2 ${card.ring}` : ""
                    }`}
                  >
                    <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${card.text}`}>
                      <span aria-hidden="true">{card.icon}</span>
                      <span>{card.label}</span>
                    </span>
                    <p className="text-3xl font-black text-white mt-1">{card.count}</p>
                    <p className="text-[11px] text-slate-300">{card.desc}</p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Search Box + "Show only alerts" Toggle + Region Chips */}
          <div className="glass-card p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <input
                  type="search"
                  aria-label="Search Indian city or state"
                  placeholder="Filter cities or states — e.g. Chennai, Srinagar, Bihar…"
                  value={searchQuery}
                  onChange={(e) => updateParam("q", e.target.value, "")}
                  className="input py-2 text-xs sm:text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer select-none px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                <input
                  type="checkbox"
                  checked={onlyAlerts}
                  onChange={(e) => updateParam("onlyAlerts", e.target.checked, false)}
                  className="accent-amber-500 w-4 h-4 rounded"
                />
                <span>Show only alerts</span>
              </label>

              <select
                aria-label="Sort hubs"
                value={indiaSort}
                onChange={(e) => setIndiaSort(e.target.value)}
                className="bg-slate-900 text-slate-100 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="severity">Sort: Severity</option>
                <option value="name">Sort: City (A–Z)</option>
                <option value="state">Sort: State (A–Z)</option>
              </select>
            </div>

            {alertRegions.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
                <span className="text-amber-300 font-bold">Top Risk Hubs:</span>
                {alertRegions.slice(0, 3).map((hub) => (
                  <button
                    key={`top-${hub.name}`}
                    type="button"
                    onClick={() => setSelectedHub(hub)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-100 hover:bg-amber-500/25 font-semibold"
                  >
                    {hub.name} ({(SEVERITY_STYLES[hub.topSeverity] || SEVERITY_STYLES.moderate).label})
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter by Indian region">
                {["All", "North", "West", "Central", "East", "Northeast", "South"].map((reg) => {
                  const count = regionAlertCounts[reg] ?? 0;
                  const isSelected = regionFilter === reg;
                  const isDimmed = count === 0 && !isSelected;

                  return (
                    <button
                      key={reg}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => updateParam("region", reg, "All")}
                      className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
                        isSelected
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : `bg-white/5 text-slate-200 border-white/15 hover:bg-white/10 ${isDimmed ? "opacity-50" : ""}`
                      }`}
                    >
                      {reg === "All" ? "All Regions" : reg}{" "}
                      <span className="font-normal">
                        ({count} {count === 1 ? "warning" : "warnings"})
                      </span>
                    </button>
                  );
                })}
              </div>

              {(severityFilter !== "All" || regionFilter !== "All" || searchQuery || onlyAlerts) && (
                <button
                  type="button"
                  onClick={() => setSearchParams({ tab: "india", view: viewMode }, { replace: true })}
                  className="text-xs text-amber-300 hover:text-amber-200 font-bold underline"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Loading Skeletons */}
          {loadingIndia && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <CardSkeleton />
              <CardSkeleton />
              <CardSkeleton />
            </div>
          )}

          {/* Error State with Retry */}
          {indiaError && !loadingIndia && !indiaData && (
            <div role="alert" className="glass-card border-rose-500/50 bg-rose-950/35 p-6 text-center space-y-3">
              <p className="text-base font-bold text-rose-200">⚠️ Failed to load Whole-India Alerts</p>
              <p className="text-xs text-slate-300">{indiaError}</p>
              <button type="button" onClick={loadIndiaAlerts} className="btn-3d-shimmer text-xs px-5">
                🔄 Retry
              </button>
            </div>
          )}

          {/* Map View */}
          {!loadingIndia && indiaData && viewMode === "map" && (
            <Suspense fallback={<CardSkeleton />}>
              <IndiaAlertMap
                regions={filteredRegions}
                onSelectHub={(hub) => setSelectedHub(hub)}
              />
            </Suspense>
          )}

          {/* Grid View */}
          {!loadingIndia && indiaData && viewMode === "grid" && (
            <div className="space-y-6">
              {/* Empty State ("All clear across India") */}
              {filteredRegions.length === 0 || (onlyAlerts && alertRegions.length === 0) ? (
                <div className="glass-card p-8 text-center space-y-2">
                  <span className="text-4xl" aria-hidden="true">✅</span>
                  <h3 className="text-lg font-extrabold text-white">All clear across India</h3>
                  <p className="text-xs sm:text-sm text-slate-300">
                    No active weather alerts match your current filters.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Alert Cities (Full Cards) */}
                  {alertRegions.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {alertRegions.map((hub) => {
                        const st = SEVERITY_STYLES[hub.topSeverity] || SEVERITY_STYLES.low;
                        const realCount = (hub.alerts || []).filter(isRealAlert).length;
                        const cardAge = formatCacheAge(hub.updatedAt || effectiveUpdatedIso);

                        return (
                          <div
                            key={hub.name}
                            onClick={() => setSelectedHub(hub)}
                            role="button"
                            tabIndex={0}
                            aria-label={`${hub.name}, ${hub.state}: ${st.label} alert - ${hub.topAlert?.title}. Click for full details.`}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedHub(hub);
                              }
                            }}
                            className={`glass-card p-4 sm:p-5 flex flex-col justify-between border cursor-pointer hover:scale-[1.01] transition-transform focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${st.border} ${st.bg}`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div>
                                  <h3 className="font-extrabold text-white text-base flex items-center gap-1.5">
                                    <span className={`w-2 h-2 rounded-full ${st.dot}`} aria-hidden="true" />
                                    <span>{hub.name}</span>
                                  </h3>
                                  <p className="text-xs text-slate-200">
                                    📍 {hub.state} · {hub.region} India
                                  </p>
                                  <p className="text-[11px] text-slate-300 font-mono">
                                    {Number(hub.latitude).toFixed(2)}°N, {Number(hub.longitude).toFixed(2)}°E
                                  </p>
                                </div>
                                <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${st.badge}`}>
                                  <span aria-hidden="true">{st.icon}</span>
                                  <span>{st.label}</span>
                                </span>
                              </div>

                              {/* Live Metrics */}
                              <div className="grid grid-cols-3 gap-2 my-3 text-center">
                                <div className="glass-metric py-2 px-1">
                                  <span className="text-[11px] text-slate-300 block">Temp</span>
                                  <span className="text-xs font-bold text-white">{hub.temp ?? "—"}°C</span>
                                </div>
                                <div className="glass-metric py-2 px-1">
                                  <span className="text-[11px] text-slate-300 block">Rain</span>
                                  <span className="text-xs font-bold text-sky-300">{hub.rainToday ?? 0} mm</span>
                                </div>
                                <div className="glass-metric py-2 px-1">
                                  <span className="text-[11px] text-slate-300 block">Wind</span>
                                  <span className="text-xs font-bold text-amber-300">{hub.wind ?? "—"} km/h</span>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <p className="text-xs font-bold text-white">{hub.topAlert?.title}</p>
                                <p className="text-xs text-slate-200 leading-relaxed line-clamp-2">{hub.topAlert?.message}</p>
                              </div>

                              {/* Lazy-loaded 48-Hour Mini Sparkline */}
                              {hub.sparkline48 && (
                                <Suspense fallback={<div className="h-11 mt-2 bg-white/5 rounded animate-pulse" />}>
                                  <MiniSparkline sparkline={hub.sparkline48} />
                                </Suspense>
                              )}
                            </div>

                            <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs gap-2">
                              <span
                                title={cardAge.exact}
                                className="text-slate-300 font-medium"
                              >
                                {realCount} {realCount === 1 ? "alert" : "alerts"} · {cardAge.relative}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleInspectCity(hub, "/");
                                }}
                                className="text-amber-300 hover:text-amber-200 font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none rounded px-1"
                              >
                                Dashboard →
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Safe Cities Collapsed Accordion (Phase 2.4 + Phase 1.1 bugfix) */}
                  {safeRegions.length > 0 && !onlyAlerts && (
                    <div className="glass-card p-4 border-emerald-500/30">
                      <button
                        type="button"
                        aria-expanded={safeExpanded}
                        onClick={() => setSafeExpanded((prev) => !prev)}
                        className="w-full flex items-center justify-between text-left focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none rounded-xl p-1"
                      >
                        <div className="flex items-center gap-2">
                          <span aria-hidden="true">✅</span>
                          <span className="text-sm font-bold text-emerald-200">
                            {safeRegions.length} {safeRegions.length === 1 ? "city" : "cities"} normal —{" "}
                            {safeExpanded ? "collapse" : "expand"}
                          </span>
                          <span className="text-xs text-slate-300 hidden sm:inline">
                            (No active alerts)
                          </span>
                        </div>
                        <span className="text-xs font-bold text-amber-300">
                          {safeExpanded ? "▲ Hide" : "▼ Show"}
                        </span>
                      </button>

                      {safeExpanded && (
                        <div className="mt-3 pt-3 border-t border-white/10 divide-y divide-white/10">
                          {safeRegions.map((hub) => {
                            const cardAge = formatCacheAge(hub.updatedAt || effectiveUpdatedIso);
                            return (
                              <div
                                key={hub.name}
                                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-emerald-300 font-bold">✅ SAFE</span>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedHub(hub)}
                                    className="font-bold text-white hover:text-amber-300 underline-offset-2 hover:underline text-left"
                                  >
                                    {hub.name}, {hub.state}
                                  </button>
                                  <span className="text-slate-300">({hub.region} India)</span>
                                  <span className="text-slate-300">· No active alerts</span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-200">
                                  <span>{hub.temp ?? "—"}°C</span>
                                  <span className="text-sky-300">{hub.rainToday ?? 0}mm</span>
                                  <span className="text-amber-300">{hub.wind ?? "—"}km/h</span>
                                  <span title={cardAge.exact} className="text-slate-300 hidden md:inline">
                                    {cardAge.relative}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleInspectCity(hub, "/")}
                                    className="text-amber-300 hover:text-amber-200 font-bold"
                                  >
                                    Dashboard →
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: SELECTED CITY ALERTS ─────────────────────────────────────── */}
      {activeTab === "city" && (
        <div className="space-y-5">
          <CitySearch />
          <div className="space-y-4">
            {realCityAlertsCount > 0 ? (
              sortedCityAlerts.filter(isRealAlert).map((alert, idx) => (
                <AlertCard key={alert.id || idx} alert={alert} />
              ))
            ) : (
              <div className="glass-card p-8 text-center text-slate-300">
                <span className="text-3xl" aria-hidden="true">✅</span>
                <p className="text-base font-bold text-white mt-2">
                  No active weather alerts for {city.name}. Last checked {ageInfo.relative}.
                </p>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Atmospheric conditions are within normal thresholds.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "disasters" && (
        <Suspense fallback={<CardSkeleton />}>
          <DisasterPanel city={city} />
        </Suspense>
      )}

      {/* Rule Threshold Reference & Source Footer (Collapsible) */}
      <div className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setThresholdsOpen((v) => !v)}
            aria-expanded={thresholdsOpen}
            className="text-sm sm:text-base font-bold text-white flex items-center gap-2 hover:text-amber-300 transition-colors"
          >
            <span aria-hidden="true">📋</span>
            <span>Alert Severity &amp; Advisory Thresholds</span>
            <span className="text-xs text-amber-300 font-semibold">
              {thresholdsOpen ? "▲ Hide" : "▼ Show"}
            </span>
          </button>
          <span className="text-xs text-slate-300">
            Sources: Open-Meteo, USGS, NDMA SACHET &amp; Open-Meteo Flood
          </span>
        </div>
        {thresholdsOpen && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-200 border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-slate-300 uppercase text-[10px] tracking-wider">
                <th className="py-2 pr-4">Metric Trigger</th>
                <th className="py-2 px-4">Threshold</th>
                <th className="py-2 px-4">Severity</th>
                <th className="py-2 pl-4">Agro & Safety Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Thunderstorm & Lightning</td>
                <td className="py-2.5 px-4 text-rose-300">WMO 95 / 96 / 99</td>
                <td className="py-2.5 px-4"><span className="text-red-300 font-bold">🚨 Red (Severe)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Halt field work, disconnect irrigation pumps, seek shelter.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Frost / Cold Wave</td>
                <td className="py-2.5 px-4 text-cyan-300">&le; 4°C min temp</td>
                <td className="py-2.5 px-4"><span className="text-orange-300 font-bold">🔶 Orange (High)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Light evening irrigation or mulch cover for potato/mustard crops.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Dense Fog & Visibility</td>
                <td className="py-2.5 px-4 text-amber-300">WMO 45 / 48</td>
                <td className="py-2.5 px-4"><span className="text-amber-300 font-bold">⚠️ Yellow (Moderate)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Slow Mandi transport; wait for dew to dry before foliar spray.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Heavy Rainfall</td>
                <td className="py-2.5 px-4 text-sky-300">&gt; 20 mm / day</td>
                <td className="py-2.5 px-4"><span className="text-orange-300 font-bold">🔶 Orange (High)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Avoid outdoor spraying, check drainage, prevent runoff.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Heat Wave</td>
                <td className="py-2.5 px-4 text-rose-300">&gt; 38°C</td>
                <td className="py-2.5 px-4"><span className="text-orange-300 font-bold">🔶 Orange (High)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Halt peak-afternoon field labor, hydrate crops & livestock.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Strong Wind</td>
                <td className="py-2.5 px-4 text-amber-300">&gt; 40 km/h</td>
                <td className="py-2.5 px-4"><span className="text-orange-300 font-bold">🔶 Orange (High)</span></td>
                <td className="py-2.5 pl-4 text-slate-300">High chemical spray drift risk; secure structures and tall crops.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Earthquake / Tsunami (USGS)</td>
                <td className="py-2.5 px-4 text-rose-300">M&ge;6.5 (&lt;300km) / Tsunami flag</td>
                <td className="py-2.5 px-4"><span className="text-red-300 font-bold">🚨 Severe / High</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Drop, Cover, Hold On; follow NDMA &amp; INCOIS warnings.</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">Official Multi-Hazard (NDMA SACHET)</td>
                <td className="py-2.5 px-4 text-amber-300">CAP Red / Orange / Yellow</td>
                <td className="py-2.5 px-4"><span className="text-orange-300 font-bold">🇮🇳 Official Feed</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Follow district administration &amp; IMD directives (Dial 112).</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-white">River Discharge / Flood (Open-Meteo)</td>
                <td className="py-2.5 px-4 text-sky-300">&ge; 500 m&sup3;/s (Mod) · &ge; 2000 m&sup3;/s (High)</td>
                <td className="py-2.5 px-4"><span className="text-sky-300 font-bold">🌊 Moderate / High</span></td>
                <td className="py-2.5 pl-4 text-slate-300">Move livestock, seeds &amp; pumps to higher ground.</td>
              </tr>
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* ── LOCATION & FULL ALERT DESCRIPTION MODAL ─────────────────────────── */}
      {selectedHub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Weather alert details for ${selectedHub.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setSelectedHub(null)}
        >
          <div
            className="glass-card liquid-chrome border border-amber-500/35 max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-white">
                    📍 {selectedHub.name}, {selectedHub.state}
                  </h2>
                  <span
                    className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                      (SEVERITY_STYLES[selectedHub.topSeverity] || SEVERITY_STYLES.low).badge
                    }`}
                  >
                    <span aria-hidden="true">
                      {(SEVERITY_STYLES[selectedHub.topSeverity] || SEVERITY_STYLES.low).icon}
                    </span>
                    <span>{(SEVERITY_STYLES[selectedHub.topSeverity] || SEVERITY_STYLES.low).label}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 font-mono">
                  {selectedHub.region} India · {Number(selectedHub.latitude).toFixed(4)}° N,{" "}
                  {Number(selectedHub.longitude).toFixed(4)}° E ·{" "}
                  {formatCacheAge(selectedHub.updatedAt || effectiveUpdatedIso).relative}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close alert detail modal"
                onClick={() => setSelectedHub(null)}
                className="btn-secondary px-2.5 py-1 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {/* Live Weather Telemetry */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="glass-metric text-center">
                <span className="text-[11px] text-slate-300 block">Temperature</span>
                <span className="text-lg font-black text-white">{selectedHub.temp ?? "—"}°C</span>
              </div>
              <div className="glass-metric text-center">
                <span className="text-[11px] text-slate-300 block">Humidity</span>
                <span className="text-lg font-black text-sky-300">{selectedHub.humidity ?? "—"}%</span>
              </div>
              <div className="glass-metric text-center">
                <span className="text-[11px] text-slate-300 block">Today Rain</span>
                <span className="text-lg font-black text-blue-300">{selectedHub.rainToday ?? 0} mm</span>
              </div>
              <div className="glass-metric text-center">
                <span className="text-[11px] text-slate-300 block">Wind Speed</span>
                <span className="text-lg font-black text-amber-300">{selectedHub.wind ?? "—"} km/h</span>
              </div>
            </div>

            {/* 48h Sparkline inside Modal */}
            {selectedHub.sparkline48 && (
              <div className="glass-metric">
                <Suspense fallback={<div className="h-11 bg-white/5 rounded" />}>
                  <MiniSparkline sparkline={selectedHub.sparkline48} />
                </Suspense>
              </div>
            )}

            {/* Full Descriptions */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Active Advisories & Action Plan
              </h3>
              {(selectedHub.alerts || [selectedHub.topAlert]).map((al, i) => (
                <AlertCard key={al.id || i} alert={al} />
              ))}
            </div>

            {/* Source Disclaimer inside Detail View */}
            <p className="text-[11px] text-slate-300 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
              ℹ️ Source: Based on Open-Meteo forecast ({formatCacheAge(selectedHub.updatedAt || effectiveUpdatedIso).exact}) — not an official IMD warning.
            </p>

            {/* Modal Footer Actions (Share + View on Dashboard + Ask AI) */}
            <div className="pt-4 border-t border-white/10 flex flex-wrap gap-2 justify-between items-center">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleShareHub(selectedHub, "whatsapp")}
                  className="btn-secondary text-xs font-bold text-emerald-300"
                >
                  📲 WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleShareHub(selectedHub, "native")}
                  className="btn-secondary text-xs font-bold"
                >
                  {copiedShare ? "✅ Copied!" : "🔗 Share / Copy"}
                </button>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    selectCity({
                      name: selectedHub.name,
                      latitude: selectedHub.latitude,
                      longitude: selectedHub.longitude,
                      admin1: selectedHub.state,
                      country: "India",
                    });
                    setSelectedHub(null);
                    updateParam("tab", "city", "city");
                  }}
                  className="btn-secondary text-xs font-bold text-amber-300"
                >
                  📍 View City Alerts
                </button>
                <button
                  type="button"
                  onClick={() => handleInspectCity(selectedHub, "/assistant")}
                  className="btn-secondary text-xs font-bold"
                >
                  🤖 Ask AI
                </button>
                <button
                  type="button"
                  onClick={() => handleInspectCity(selectedHub, "/")}
                  className="btn-3d-shimmer text-xs px-5"
                >
                  🏠 View on Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
