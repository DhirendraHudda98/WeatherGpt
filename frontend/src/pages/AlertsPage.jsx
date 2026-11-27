import { useState, useEffect } from "react";
import CitySearch from "../components/CitySearch.jsx";
import AlertCard from "../components/AlertCard.jsx";
import { ErrorBox } from "../components/Skeleton.jsx";

const DEFAULT_CITY = { name: "Delhi", lat: 28.61, lon: 77.23 };

export default function AlertsPage() {
  const [city, setCity] = useState(DEFAULT_CITY);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchAlerts(city.lat, city.lon);
  }, [city]);

  async function fetchAlerts(lat, lon) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/alerts?lat=${lat}&lon=${lon}`);
      if (!res.ok) throw new Error((await res.json()).error || "Failed to load alerts");
      const data = await res.json();
      setAlerts(data.alerts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const severityOrder = { severe: 0, high: 1, medium: 2, low: 3 };
  const sorted = [...alerts].sort(
    (a, b) => (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9)
  );

  const counts = alerts.reduce((acc, a) => {
    acc[a.severity] = (acc[a.severity] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-white">⚠️ Weather Alerts</h1>
      <p className="text-slate-400">
        Rule-based alerts generated from live forecast data and local sensor readings.
      </p>

      <CitySearch onSelectCity={setCity} />

      {/* Summary badges */}
      {alerts.length > 0 && (
        <div className="flex gap-3 flex-wrap">
          {["severe", "high", "medium", "low"].map((s) =>
            counts[s] ? (
              <span
                key={s}
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  s === "severe"
                    ? "bg-red-800 text-red-200"
                    : s === "high"
                    ? "bg-orange-800 text-orange-200"
                    : s === "medium"
                    ? "bg-yellow-800 text-yellow-200"
                    : "bg-green-800 text-green-200"
                }`}
              >
                {counts[s]} {s}
              </span>
            ) : null
          )}
        </div>
      )}

      {error && <ErrorBox message={error} />}

      {loading && (
        <div className="text-slate-400 animate-pulse">Loading alerts…</div>
      )}

      {!loading && sorted.length > 0 && (
        <div className="space-y-4">
          {sorted.map((alert, i) => (
            <AlertCard key={i} alert={alert} />
          ))}
        </div>
      )}

      {!loading && alerts.length === 0 && !error && (
        <div className="card text-center py-10 text-slate-400">
          No alerts for {city.name}. Conditions look fine. ✅
        </div>
      )}

      {/* Legend */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-3">🎨 Severity Legend</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          {[
            { label: "Low — Safe", color: "text-green-400", bg: "bg-green-900/20" },
            { label: "Medium — Caution", color: "text-yellow-400", bg: "bg-yellow-900/20" },
            { label: "High — Action needed", color: "text-orange-400", bg: "bg-orange-900/20" },
            { label: "Severe — Danger", color: "text-red-400", bg: "bg-red-900/20" },
          ].map(({ label, color, bg }) => (
            <div key={label} className={`${bg} rounded-xl px-3 py-2 ${color} text-xs font-medium`}>
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
