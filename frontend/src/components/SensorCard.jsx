import { isStale } from "../utils/weatherCodes.js";

export default function SensorCard({ sensor }) {
  if (!sensor) {
    return (
      <div className="card flex items-center justify-between border-dashed border-slate-700/80 p-5">
        <div className="flex items-center gap-3.5 text-slate-400">
          <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xl">
            📡
          </div>
          <div>
            <p className="font-semibold text-slate-300">ESP32 Weather Station Waiting</p>
            <p className="text-xs text-slate-500">Post readings to <code>/api/sensor</code> to view live telemetry.</p>
          </div>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 border border-slate-700 font-mono">
          STANDBY
        </span>
      </div>
    );
  }

  const stale = isStale(sensor.created_at, 30);

  return (
    <div className="card bg-gradient-to-br from-slate-900/95 via-slate-850 to-slate-900 border-amber-500/20 shadow-xl">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-amber-500/15">
        <div className="flex items-center gap-2.5">
          <span className="text-xl">📡</span>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">ESP32 IoT Station</h2>
            <p className="text-[11px] text-slate-400 font-mono">Device: <span className="text-amber-300">{sensor.device_id || "weather_station_01"}</span></p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1.5 ${
              stale
                ? "bg-amber-950/60 text-amber-300 border border-amber-700/50"
                : "bg-emerald-950/60 text-emerald-300 border border-emerald-600/50 shadow-sm shadow-emerald-900/40"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${stale ? "bg-amber-400" : "bg-emerald-400 animate-pulse"}`} />
            <span>{stale ? "Telemetry Stale" : "Live Streaming"}</span>
          </span>
        </div>
      </div>

      {stale && (
        <p className="text-amber-300 text-xs mb-3 bg-amber-950/30 border border-amber-800/40 px-3 py-2 rounded-xl flex items-center gap-2">
          <span>⚠️</span>
          <span>Station has not pushed data within the last 30 minutes. Showing last stored record.</span>
        </p>
      )}

      {/* Grid of Telemetry Values */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-3 text-center">
          <p className="text-[11px] uppercase tracking-wider text-amber-300/70 font-semibold">Temperature</p>
          <p className="text-2xl font-extrabold text-white mt-0.5">{sensor.temperature}°C</p>
          <p className="text-[10px] text-slate-500">BME280 probe</p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-3 text-center">
          <p className="text-[11px] uppercase tracking-wider text-amber-300/70 font-semibold">Humidity</p>
          <p className="text-2xl font-extrabold text-white mt-0.5">{sensor.humidity}%</p>
          <p className="text-[10px] text-slate-500">RH</p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-3 text-center">
          <p className="text-[11px] uppercase tracking-wider text-amber-300/70 font-semibold">Pressure</p>
          <p className="text-2xl font-extrabold text-white mt-0.5">{sensor.pressure ?? "—"}</p>
          <p className="text-[10px] text-slate-500">hPa</p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-3 text-center">
          <p className="text-[11px] uppercase tracking-wider text-amber-300/70 font-semibold">Rain Gauge</p>
          <p className="text-2xl font-extrabold text-blue-300 mt-0.5">{sensor.rain_mm ?? 0} mm</p>
          <p className="text-[10px] text-slate-500">Tipping bucket</p>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-3 pt-2.5 border-t border-slate-800">
        <span>Station GPS: {sensor.latitude ?? 28.61}°, {sensor.longitude ?? 77.23}°</span>
        <span>Synced: {sensor.created_at ? new Date(sensor.created_at).toLocaleTimeString() : "—"}</span>
      </div>
    </div>
  );
}
