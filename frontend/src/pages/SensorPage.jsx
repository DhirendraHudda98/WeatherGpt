import { useState, useEffect } from "react";
import SensorCard from "../components/SensorCard.jsx";
import Esp32DigitalTwin from "../components/Esp32DigitalTwin.jsx";
import { SensorHistoryChart } from "../components/Charts/WeatherCharts.jsx";
import { ErrorBox } from "../components/Skeleton.jsx";
import { useSensor } from "../hooks/useSensor.js";

const RANGES = ["24h", "7d", "30d"];
const METRICS = ["temperature", "humidity", "pressure", "rain_mm"];

export default function SensorPage() {
  const { latest, history, loading, error, fetchHistory } = useSensor();
  const [range, setRange] = useState("24h");
  const [metric, setMetric] = useState("temperature");

  useEffect(() => {
    fetchHistory(range);
  }, [range, fetchHistory]);

  // Compute stats
  const stats =
    history.length > 0
      ? METRICS.reduce((acc, m) => {
          const vals = history.map((r) => r[m]).filter((v) => v !== null && v !== undefined);
          if (vals.length === 0) return acc;
          acc[m] = {
            avg: (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1),
            min: Math.min(...vals).toFixed(1),
            max: Math.max(...vals).toFixed(1),
          };
          return acc;
        }, {})
      : null;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-white">📡 Sensor Station</h1>

      {error && <ErrorBox message={error} />}

      {/* Interactive ESP32 Digital Twin */}
      <Esp32DigitalTwin sensor={latest} />

      <SensorCard sensor={latest} />

      {/* Stats summary */}
      {stats && (
        <div className="card">
          <h2 className="text-lg font-semibold text-white mb-4">📊 Statistics — {range}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {METRICS.map((m) =>
              stats[m] ? (
                <div key={m} className="bg-slate-700/50 rounded-xl p-4 text-center">
                  <p className="text-xs text-slate-400 uppercase mb-2">{m.replace("_", " ")}</p>
                  <p className="text-xl font-bold text-white">{stats[m].avg}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    ↓ {stats[m].min} · ↑ {stats[m].max}
                  </p>
                </div>
              ) : null
            )}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex gap-2">
          {RANGES.map((r) => (
            <button key={r} className={r === range ? "btn-primary" : "btn-secondary"} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
        <div className="flex gap-2 ml-auto">
          {METRICS.map((m) => (
            <button
              key={m}
              className={m === metric ? "btn-primary" : "btn-secondary"}
              onClick={() => setMetric(m)}
            >
              {m.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="text-slate-400 animate-pulse">Loading sensor history…</p>}

      {history.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          <SensorHistoryChart history={history} metric={metric} />
          <SensorHistoryChart history={history} metric={metric === "temperature" ? "humidity" : "temperature"} />
        </div>
      )}

      {!loading && history.length === 0 && (
        <div className="card text-slate-400 text-center py-10">
          No sensor history found. Make sure your ESP32 is sending data to <code>/api/sensor</code>.
        </div>
      )}
    </div>
  );
}
