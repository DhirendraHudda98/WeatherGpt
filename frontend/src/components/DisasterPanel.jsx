import React, { useCallback, useEffect, useMemo, useState } from "react";
import AlertCard from "./AlertCard.jsx";
import { CardSkeleton } from "./Skeleton.jsx";
import { useWeatherContext } from "../context/WeatherContext.jsx";

const TYPE_ICONS = {
  earthquake: "🌋",
  tsunami: "🌊",
  cyclone: "🌀",
  flood: "🌊",
  volcano: "🌋",
  drought: "🏜️",
  wildfire: "🔥",
};

const HAZARD_TYPES = [
  { id: "all", label: "All Hazards" },
  { id: "earthquake", label: "Earthquake" },
  { id: "tsunami", label: "Tsunami Watch" },
  { id: "cyclone", label: "Cyclone" },
  { id: "flood", label: "Flood" },
  { id: "volcano", label: "Volcano" },
  { id: "drought", label: "Drought" },
  { id: "wildfire", label: "Wildfire" },
];

function formatAgeHours(ageHours) {
  if (ageHours === null || ageHours === undefined || Number.isNaN(Number(ageHours))) return "Recently";
  const h = Number(ageHours);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 48) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export default function DisasterPanel({ city, initialData = null }) {
  const { t } = useWeatherContext();
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState(null);
  const [selectedType, setSelectedType] = useState("all");
  const [showMinor, setShowMinor] = useState(false);

  const fetchDisasters = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (Number.isFinite(Number(city?.latitude)) && Number.isFinite(Number(city?.longitude))) {
          params.set("lat", String(city.latitude));
          params.set("lon", String(city.longitude));
        }
        if (forceRefresh) params.set("refresh", "1");

        const res = await fetch(`/api/disasters?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Unable to load disaster alerts.");
        }
        setData(json);
      } catch (err) {
        setError(err.message || "Failed to load disaster feeds.");
      } finally {
        setLoading(false);
      }
    },
    [city?.latitude, city?.longitude]
  );

  useEffect(() => {
    if (!initialData) {
      fetchDisasters(false);
    }
  }, [fetchDisasters, initialData]);

  const events = data?.events || [];
  const nearby = data?.nearby || [];
  const summary = data?.summary || { total: 0, byType: {}, bySeverity: {} };

  const activeRegionEvents = useMemo(() => {
    return events.filter((e) => {
      if (e.severity === "low") return false;
      return selectedType === "all" || e.type === selectedType;
    });
  }, [events, selectedType]);

  const minorEvents = useMemo(() => {
    return events.filter((e) => e.severity === "low");
  }, [events]);

  if (loading && !data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading disaster alerts">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        role="alert"
        className="glass-card p-6 border border-rose-500/40 bg-rose-950/20 text-center space-y-3"
      >
        <p className="text-sm font-bold text-rose-300">{error}</p>
        <button type="button" onClick={() => fetchDisasters(true)} className="btn-primary text-xs px-4 py-2">
          Retry
        </button>
      </div>
    );
  }

  const partialFailure =
    data?.sources &&
    ((data.sources.usgs && !data.sources.usgs.ok) || (data.sources.gdacs && !data.sources.gdacs.ok));

  return (
    <div className="space-y-6">
      {/* Official Disclaimer & Emergency Links */}
      <section
        aria-label="Disaster warning disclaimer"
        className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1">
          <p className="text-xs sm:text-sm font-extrabold text-amber-300">
            {t("disasterDisclaimer")}
          </p>
          <p className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: "var(--muted)" }}>
            <span>Official portals:</span>
            <a href="https://mausam.imd.gov.in" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline font-semibold">
              IMD (mausam.imd.gov.in)
            </a>
            <a href="https://incois.gov.in" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline font-semibold">
              INCOIS (incois.gov.in)
            </a>
            <a href="https://ndma.gov.in" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline font-semibold">
              NDMA (ndma.gov.in)
            </a>
            <strong className="text-rose-300">Emergency: Call 112</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchDisasters(true)}
          disabled={loading}
          aria-label="Refresh disaster alerts"
          className="btn-secondary text-xs px-3 py-2 shrink-0 disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </section>

      {/* Offline / Partial Data Notices */}
      {data?.offline && (
        <div role="status" className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200 font-semibold">
          Offline Mode — showing cached disaster snapshot ({data.last_updated ? new Date(data.last_updated).toLocaleString() : "saved earlier"}).
        </div>
      )}

      {partialFailure && !data?.offline && (
        <div role="status" className="rounded-xl border border-orange-500/40 bg-orange-950/25 px-4 py-2.5 text-xs text-orange-200">
          Partial data notice:
          {!data.sources.usgs?.ok ? " USGS earthquake feed unavailable." : ""}
          {!data.sources.gdacs?.ok ? " GDACS cyclone/flood/drought feed unavailable." : ""}
        </div>
      )}

      {/* Near Selected City Section */}
      <section aria-label={`Disaster alerts near ${city?.name || "selected city"}`} className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base sm:text-lg font-extrabold text-white">
            {t("nearCityLabel")} {city?.name || "Selected City"} ({nearby.length})
          </h2>
          <span className="text-xs" style={{ color: "var(--muted)" }}>
            Relevance radii: Quake 500 km · Tsunami 2500 km · Cyclone 1500 km
          </span>
        </div>

        {nearby.length === 0 ? (
          <div className="glass-card p-5 text-sm" style={{ color: "var(--muted)" }}>
            {t("noNearbyDisasters")}
          </div>
        ) : (
          <div className="space-y-3">
            {nearby.map((ev) => (
              <AlertCard
                key={ev.id}
                alert={{
                  ...ev,
                  icon: TYPE_ICONS[ev.type] || "⚠️",
                  message: `${ev.message} (${ev.distanceKm} km away · ${formatAgeHours(ev.ageHours)} · ${ev.source})`,
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* India & Indian Ocean Region Monitor */}
      <section aria-label="India and Indian Ocean disaster monitor" className="space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-white">
          {t("regionMonitorLabel")} ({activeRegionEvents.length})
        </h2>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter disasters by hazard type">
          {HAZARD_TYPES.map((ht) => {
            const count =
              ht.id === "all"
                ? events.filter((e) => e.severity !== "low").length
                : summary.byType?.[ht.id] || 0;
            const active = selectedType === ht.id;
            return (
              <button
                key={ht.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedType(ht.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  active
                    ? "bg-amber-500 text-slate-950 border-amber-400"
                    : "liquid-pill text-slate-300 hover:border-amber-400/50"
                }`}
              >
                {ht.label} ({count})
              </button>
            );
          })}
        </div>

        {activeRegionEvents.length === 0 ? (
          <div className="glass-card p-5 text-sm" style={{ color: "var(--muted)" }}>
            No active moderate, high, or severe disaster alerts in this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {activeRegionEvents.map((ev) => (
              <AlertCard
                key={ev.id}
                alert={{
                  ...ev,
                  icon: TYPE_ICONS[ev.type] || "⚠️",
                  message: `${ev.message} (${formatAgeHours(ev.ageHours)} · ${ev.source})`,
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Collapsed Past Week and Minor Events */}
      <section aria-label="Past week and minor events" className="glass-card overflow-hidden">
        <button
          type="button"
          aria-expanded={showMinor}
          onClick={() => setShowMinor((prev) => !prev)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/5"
        >
          <span>
            {t("pastMinorLabel")} ({minorEvents.length})
          </span>
          <span>{showMinor ? "▲ Hide" : "▼ Expand"}</span>
        </button>

        {showMinor && (
          <div className="border-t divide-y divide-white/10" style={{ borderColor: "var(--border)" }}>
            {minorEvents.length === 0 ? (
              <p className="p-4 text-xs" style={{ color: "var(--muted)" }}>
                No minor or past-week informational events recorded.
              </p>
            ) : (
              minorEvents.slice(0, 30).map((ev) => (
                <div key={ev.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs flex-wrap">
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true">{TYPE_ICONS[ev.type] || "🌋"}</span>
                    <span className="font-semibold text-slate-200">{ev.title}</span>
                    <span style={{ color: "var(--muted)" }}>
                      · {formatAgeHours(ev.ageHours)} · {ev.source}
                    </span>
                  </div>
                  {ev.url && (
                    <a
                      href={ev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:underline font-semibold"
                    >
                      Source details &rarr;
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
