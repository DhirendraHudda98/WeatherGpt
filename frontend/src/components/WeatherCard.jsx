import { getWeatherInfo, windDirection } from "../utils/weatherCodes.js";

// SVG Wind Compass with rotating needle & cardinal points
function WindCompass({ deg = 0, speed = 0 }) {
  const safeDeg = deg ?? 0;
  return (
    <div className="flex flex-col items-center justify-center p-3 bg-slate-850/80 border border-slate-700/60 rounded-xl hover:border-amber-500/30 transition-all">
      <div className="flex items-center justify-between w-full mb-2">
        <span className="label">Wind Dial</span>
        <span className="text-xs text-amber-300 font-bold">{speed} km/h</span>
      </div>
      <div className="relative w-28 h-28 flex items-center justify-center">
        {/* Outer Ring & Compass Marks */}
        <svg className="w-full h-full" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" className="stroke-slate-700/70" strokeWidth="2" fill="none" />
          <circle cx="50" cy="50" r="40" className="stroke-slate-800" strokeWidth="4" fill="rgba(15, 23, 42, 0.6)" />
          
          {/* Tick marks */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line
              key={angle}
              x1="50"
              y1="10"
              x2="50"
              y2={angle % 90 === 0 ? "14" : "12"}
              transform={`rotate(${angle} 50 50)`}
              stroke={angle === 0 ? "#ef4444" : "#94a3b8"}
              strokeWidth={angle % 90 === 0 ? "1.8" : "1"}
            />
          ))}

          {/* Cardinal Directions */}
          <text x="50" y="22" textAnchor="middle" fill="#ef4444" fontSize="8" fontWeight="bold">N</text>
          <text x="82" y="53" textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="bold">E</text>
          <text x="50" y="85" textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="bold">S</text>
          <text x="18" y="53" textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="bold">W</text>

          {/* Center Pivot Point */}
          <circle cx="50" cy="50" r="3.5" fill="#f59e0b" />
        </svg>

        {/* Animated Compass Needle */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-transform duration-700 ease-out pointer-events-none"
          style={{ transform: `rotate(${safeDeg}deg)` }}
        >
          <svg className="w-20 h-20" viewBox="0 0 80 80">
            {/* North Red Pointer */}
            <polygon points="40,14 44,40 40,36 36,40" fill="#ef4444" />
            {/* South Silver Pointer */}
            <polygon points="40,66 44,40 40,36 36,40" fill="#94a3b8" />
          </svg>
        </div>
      </div>
      <p className="text-xs text-slate-300 font-semibold mt-1">
        {windDirection(safeDeg)} · {safeDeg}°
      </p>
    </div>
  );
}

// Semi-circular UV Index Gauge
function UVSpeedometer({ uv = 0 }) {
  const safeUv = Math.max(0, Math.min(12, uv ?? 0));
  // Map 0-12 to angle: -90deg to +90deg (180deg arc)
  const angle = (safeUv / 12) * 180 - 90;

  const getUvColor = (val) => {
    if (val < 3) return { text: "text-emerald-400", hex: "#10b981", label: "Low Risk" };
    if (val < 6) return { text: "text-amber-400", hex: "#f59e0b", label: "Moderate" };
    if (val < 8) return { text: "text-orange-500", hex: "#f97316", label: "High Risk" };
    if (val < 11) return { text: "text-rose-500", hex: "#f43f5e", label: "Very High" };
    return { text: "text-purple-400", hex: "#a855f7", label: "Extreme" };
  };

  const status = getUvColor(safeUv);
  // Radius 36, Arc length ~ 113.1
  const strokeDash = 113.1;
  const progress = (safeUv / 12) * strokeDash;

  return (
    <div className="flex flex-col items-center justify-center p-3 bg-slate-850/80 border border-slate-700/60 rounded-xl hover:border-amber-500/30 transition-all">
      <div className="flex items-center justify-between w-full mb-1">
        <span className="label">UV Solar Index</span>
        <span className={`text-xs font-bold ${status.text}`}>{status.label}</span>
      </div>

      <div className="relative w-28 h-20 flex items-center justify-center overflow-hidden">
        <svg className="w-28 h-28 transform -rotate-90 mt-4" viewBox="0 0 100 100">
          {/* Background Track */}
          <circle
            cx="50"
            cy="50"
            r="36"
            fill="none"
            stroke="#1e293b"
            strokeWidth="9"
            strokeDasharray={`${strokeDash} ${strokeDash * 2}`}
            strokeLinecap="round"
          />
          {/* Active Gradient Arc */}
          <circle
            cx="50"
            cy="50"
            r="36"
            fill="none"
            stroke={status.hex}
            strokeWidth="9"
            strokeDasharray={`${progress} ${strokeDash * 2}`}
            strokeLinecap="round"
            className="transition-all duration-700"
          />
        </svg>

        {/* Value Overlay */}
        <div className="absolute bottom-1 text-center">
          <span className="text-2xl font-black text-white">{safeUv}</span>
          <span className="text-[10px] text-slate-400 block -mt-1 font-medium">INDEX / 12</span>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 mt-1">
        {safeUv >= 6 ? "⚠️ Sun protection advised" : "✓ Normal exposure safe"}
      </p>
    </div>
  );
}

function Metric({ label, value, unit = "", sub = "", icon = "" }) {
  return (
    <div className="bg-slate-850/80 border border-slate-700/60 hover:border-amber-500/30 rounded-xl p-3.5 flex flex-col justify-between transition-all">
      <div className="flex items-center justify-between">
        <p className="label">{label}</p>
        {icon && <span className="text-base opacity-80">{icon}</span>}
      </div>
      <p className="metric-value mt-1">
        {value ?? "—"}
        {value !== undefined && value !== null && unit && (
          <span className="text-base text-amber-300/80 ml-1 font-semibold">{unit}</span>
        )}
      </p>
      {sub && <p className="text-[11px] text-slate-400 mt-1 truncate">{sub}</p>}
    </div>
  );
}

export default function WeatherCard({ current, timezone }) {
  if (!current) {
    return (
      <div className="card flex items-center justify-center h-40 text-slate-500">
        No weather data — search a city above or tap Locate Me
      </div>
    );
  }

  const info = getWeatherInfo(current.weather_code);
  const isDay = current.is_day === 1;

  return (
    <div className="card bg-gradient-to-br from-slate-900/90 via-slate-850 to-slate-900 border-amber-500/20 shadow-2xl">
      {/* Top Banner with Temperature & Weather Condition */}
      <div className="flex items-center justify-between pb-6 mb-5 border-b border-amber-500/15">
        <div>
          <span className="heritage-badge mb-2 inline-block">
            {isDay ? "Daytime Atmosphere" : "Nighttime Atmosphere"}
          </span>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="text-6xl font-extrabold text-white tracking-tighter">
              {Math.round(current.temperature_2m)}°C
            </span>
            <span className="text-amber-300/90 text-sm font-semibold">
              Feels like {Math.round(current.apparent_temperature)}°C
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Barometric Surface Pressure: {current.surface_pressure} hPa
          </p>
        </div>

        <div className="text-center p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
          <p className="text-5xl filter drop-shadow-md">{isDay ? info.emoji : "🌙"}</p>
          <p className="text-xs font-bold text-amber-300 mt-1 uppercase tracking-wide">{info.label}</p>
        </div>
      </div>

      {/* Visual Interactive Gauges Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <WindCompass deg={current.wind_direction_10m} speed={current.wind_speed_10m} />
        <UVSpeedometer uv={current.uv_index} />
      </div>

      {/* Grid of Secondary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Metric label="Humidity" value={current.relative_humidity_2m} unit="%" icon="💧" />
        <Metric label="Precipitation" value={current.precipitation} unit="mm" icon="🌧" />
        <Metric label="Wind Gusts" value={current.wind_gusts_10m ?? current.wind_speed_10m} unit="km/h" icon="💨" />
        <Metric label="Surface Pressure" value={current.surface_pressure} unit="hPa" icon="🔵" />
        <Metric label="Cloud Cover" value={current.cloud_cover ?? "—"} unit="%" icon="☁️" />
        {timezone && <Metric label="Timezone" value={timezone} icon="🌐" />}
      </div>
    </div>
  );
}
